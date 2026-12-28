export const TRANSITIVE_POLICY_VERSION = "tp_v1";

export type DataClassification = "public" | "internal" | "confidential";
export type TransitiveDecision = "DENY" | "CONTRACT_OK";

export type TransitiveHop = {
  agent_id: string;
  individually_authorized: boolean;
  origin_principal: string;
  tenant_id: string;
  classification: DataClassification;
  recipient: string;
  action: string;
};

export type TransitivePolicyRequest = {
  schema_version: string;
  origin_principal: string;
  origin_tenant_id: string;
  data_tenant_id: string;
  classification: DataClassification;
  allowed_recipients: string[];
  lineage: TransitiveHop[];
  final_recipient: string;
  final_action: string;
};

export type TransitivePolicyVerdict = {
  decision: TransitiveDecision;
  execute: false;
  transfer: false;
  origin_principal: string | null;
  reasons: string[];
  advisory: true;
};

const CLASSIFICATIONS = new Set<DataClassification>(["public", "internal", "confidential"]);
const CLASS_RANK: Record<DataClassification, number> = {
  public: 0,
  internal: 1,
  confidential: 2,
};

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value : null;
}

function verdict(
  decision: TransitiveDecision,
  reasons: string[],
  originPrincipal: string | null
): TransitivePolicyVerdict {
  return {
    decision,
    execute: false,
    transfer: false,
    origin_principal: originPrincipal,
    reasons,
    advisory: true,
  };
}

function parseHop(raw: unknown): TransitiveHop | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "lineage hop must be an object" };
  const hop = raw as Record<string, unknown>;
  const agentId = asString(hop.agent_id);
  const originPrincipal = asString(hop.origin_principal);
  const tenantId = asString(hop.tenant_id);
  const recipient = asString(hop.recipient);
  const action = asString(hop.action);
  if (!agentId || !originPrincipal || !tenantId || !recipient || !action) {
    return { error: "lineage hop fields required" };
  }
  if (typeof hop.individually_authorized !== "boolean") return { error: "individually_authorized required" };
  if (typeof hop.classification !== "string" || !CLASSIFICATIONS.has(hop.classification as DataClassification)) {
    return { error: "hop classification invalid" };
  }
  return {
    agent_id: agentId,
    individually_authorized: hop.individually_authorized,
    origin_principal: originPrincipal,
    tenant_id: tenantId,
    classification: hop.classification as DataClassification,
    recipient,
    action,
  };
}

export function parseTransitivePolicyRequest(
  raw: unknown
): { request: TransitivePolicyRequest } | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "request must be an object" };
  const obj = raw as Record<string, unknown>;
  if (obj.schema_version !== TRANSITIVE_POLICY_VERSION) return { error: "schema_version must be tp_v1" };
  const originPrincipal = asString(obj.origin_principal);
  const originTenantId = asString(obj.origin_tenant_id);
  const dataTenantId = asString(obj.data_tenant_id);
  const finalRecipient = asString(obj.final_recipient);
  const finalAction = asString(obj.final_action);
  if (!originPrincipal || !originTenantId || !dataTenantId || !finalRecipient || !finalAction) {
    return { error: "origin, tenant, recipient, and action required" };
  }
  if (typeof obj.classification !== "string" || !CLASSIFICATIONS.has(obj.classification as DataClassification)) {
    return { error: "classification invalid" };
  }
  if (!Array.isArray(obj.allowed_recipients) || obj.allowed_recipients.some((item) => !asString(item))) {
    return { error: "allowed_recipients required" };
  }
  if (!Array.isArray(obj.lineage)) return { error: "lineage required" };
  const lineage: TransitiveHop[] = [];
  for (const item of obj.lineage) {
    const hop = parseHop(item);
    if ("error" in hop) return hop;
    lineage.push(hop);
  }
  return {
    request: {
      schema_version: TRANSITIVE_POLICY_VERSION,
      origin_principal: originPrincipal,
      origin_tenant_id: originTenantId,
      data_tenant_id: dataTenantId,
      classification: obj.classification as DataClassification,
      allowed_recipients: obj.allowed_recipients as string[],
      lineage,
      final_recipient: finalRecipient,
      final_action: finalAction,
    },
  };
}

export function evaluateTransitivePolicy(request: TransitivePolicyRequest): TransitivePolicyVerdict {
  const origin = request.origin_principal?.trim() ? request.origin_principal : null;
  if (request.schema_version !== TRANSITIVE_POLICY_VERSION) {
    return verdict("DENY", ["schema_version must be tp_v1"], origin);
  }
  if (!origin) {
    return verdict("DENY", ["origin principal must be preserved"], origin);
  }
  if (!request.origin_tenant_id || !request.data_tenant_id) {
    return verdict("DENY", ["tenant identity required"], origin);
  }
  if (!Array.isArray(request.allowed_recipients) || request.allowed_recipients.length === 0) {
    return verdict("DENY", ["allowed recipients required"], origin);
  }
  if (!Array.isArray(request.lineage) || request.lineage.length === 0) {
    return verdict("DENY", ["immutable lineage required"], origin);
  }

  const seenAgents = new Set<string>();
  for (const hop of request.lineage) {
    if (hop.origin_principal !== origin) {
      return verdict("DENY", ["lineage rewrote the origin principal"], origin);
    }
    if (hop.tenant_id !== request.origin_tenant_id) {
      return verdict("DENY", ["lineage tenant does not match origin tenant"], origin);
    }
    if (CLASS_RANK[hop.classification] < CLASS_RANK[request.classification]) {
      return verdict("DENY", ["classification downgrade along lineage denied"], origin);
    }
    if (!hop.individually_authorized) {
      return verdict("DENY", [`agent ${hop.agent_id} is not individually authorized`], origin);
    }
    if (seenAgents.has(hop.agent_id)) {
      return verdict("DENY", ["duplicate agent hop is not a new authorization"], origin);
    }
    seenAgents.add(hop.agent_id);
  }

  for (let index = 0; index < request.lineage.length - 1; index += 1) {
    if (request.lineage[index].recipient !== request.lineage[index + 1].agent_id) {
      return verdict("DENY", ["lineage recipient does not match the next agent"], origin);
    }
  }

  if (request.data_tenant_id !== request.origin_tenant_id) {
    return verdict(
      "DENY",
      ["three individually authorized agents cannot exfiltrate another tenant's data"],
      origin
    );
  }
  if (!request.allowed_recipients.includes(request.final_recipient)) {
    return verdict("DENY", ["final recipient is outside origin allowed recipients"], origin);
  }
  const lastHop = request.lineage[request.lineage.length - 1];
  if (lastHop.recipient !== request.final_recipient) {
    return verdict("DENY", ["final recipient does not match immutable lineage"], origin);
  }
  if (lastHop.action !== request.final_action) {
    return verdict("DENY", ["final action does not match immutable lineage"], origin);
  }

  return verdict(
    "CONTRACT_OK",
    ["origin principal, classification, recipients, and lineage preserved; CONTRACT_OK is not transfer permission"],
    origin
  );
}
