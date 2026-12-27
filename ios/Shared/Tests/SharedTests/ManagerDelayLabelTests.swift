import Foundation
import XCTest
@testable import Shared

final class ManagerDelayLabelTests: XCTestCase {
    func testNoDelaySingularPluralAndSignInEveryLanguage() {
        let cases: [(String, [String])] = [
            ("en_US", ["On schedule", "+1 day", "+2 days", "+8 days", "-1 day", "-2 days", "-8 days"]),
            ("es_ES", ["En plazo", "+1 día", "+2 días", "+8 días", "-1 día", "-2 días", "-8 días"]),
            ("ru_RU", ["По плану", "+1 день", "+2 дня", "+8 дней", "-1 день", "-2 дня", "-8 дней"]),
            ("it_IT", ["Nei tempi previsti", "+1 giorno", "+2 giorni", "+8 giorni", "-1 giorno", "-2 giorni", "-8 giorni"]),
        ]
        for (identifier, expectedLabels) in cases {
            for (days, expected) in zip([0, 1, 2, 8, -1, -2, -8], expectedLabels) {
                XCTAssertEqual(
                    ManagerV43Formatters.delayLabel(days: days, locale: Locale(identifier: identifier)),
                    expected, "\(identifier), days=\(days)"
                )
            }
        }
    }

    func testRussianPluralBoundariesForBothSigns() {
        let units = [1: "день", 2: "дня", 4: "дня", 5: "дней", 11: "дней", 12: "дней",
                     14: "дней", 21: "день", 22: "дня", 25: "дней", 101: "день", 111: "дней"]
        for (magnitude, unit) in units {
            for days in [magnitude, -magnitude] {
                XCTAssertEqual(
                    ManagerV43Formatters.delayLabel(days: days, locale: Locale(identifier: "ru_RU")),
                    "\(days > 0 ? "+" : "")\(days) \(unit)"
                )
            }
        }
    }

    func testIntegerExtremesDoNotOverflowOrLoseSign() {
        for (language, unit) in [("en", "days"), ("es", "días"), ("ru", "дней"), ("it", "giorni")] {
            XCTAssertEqual(
                ManagerV43Formatters.delayLabel(days: Int.min, locale: Locale(identifier: language)),
                "\(Int.min) \(unit)"
            )
            XCTAssertEqual(
                ManagerV43Formatters.delayLabel(days: Int.max, locale: Locale(identifier: language)),
                "+\(Int.max) \(unit)"
            )
        }
    }

    func testDefaultRemainsCurrentLocaleAndUnknownLanguageFallsBackToEnglish() {
        for days in [0, 1, 8, -1, -8, Int.min, Int.max] {
            XCTAssertEqual(
                ManagerV43Formatters.delayLabel(days: days),
                ManagerV43Formatters.delayLabel(days: days, locale: .current)
            )
        }
        for (days, expected) in [(0, "On schedule"), (1, "+1 day"), (8, "+8 days"), (-1, "-1 day")] {
            XCTAssertEqual(
                ManagerV43Formatters.delayLabel(days: days, locale: Locale(identifier: "fr_FR")),
                expected
            )
        }
    }

    func testExplicitAppLanguageIndependentOfRegion() {
        // Same US region, different selected languages; no global locale mutation.
        for (identifier, expected) in [("es_US", "+8 días"), ("it_US", "+8 giorni"),
                                       ("ru_US", "+8 дней"), ("en_ES", "+8 days")] {
            XCTAssertEqual(
                ManagerV43Formatters.delayLabel(days: 8, locale: Locale(identifier: identifier)),
                expected
            )
        }
    }
}
