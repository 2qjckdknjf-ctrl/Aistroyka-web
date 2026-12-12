-- Pin search_path on quantity immutability trigger functions (Supabase advisor WARN).
-- Behavior unchanged; only closes mutable search_path risk.

alter function public.enforce_quantity_work_specification_immutable()
  set search_path = public;

alter function public.enforce_quantity_input_snapshot_immutable()
  set search_path = public;

alter function public.enforce_quantity_calculation_revision_immutable()
  set search_path = public;

alter function public.enforce_quantity_acceptance_decision_immutable()
  set search_path = public;
