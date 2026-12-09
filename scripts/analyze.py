#!/usr/bin/env python3
"""Analyze a Brasaland incident CSV from the command line."""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

REPOSITORY_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(REPOSITORY_ROOT / "services" / "api"))

from app.domains.incidents.analysis import (  # noqa: E402
    INVALID_RULE_LABELS,
    VALID_CATEGORIES,
    VALID_STATUSES,
    CSVFormatError,
    analyze_incidents,
    export_results_csv,
)


def print_summary(summary: dict) -> None:
    """Print a compact operator-focused report."""
    print("=" * 60)
    print("  BRASALAND - INCIDENT REPORT ANALYSIS")
    print(f"  Source file: {summary['source_file']}")
    print("=" * 60)
    print()
    print(f"TOTAL RECORDS IN FILE .......... {summary['total_records']}")
    print(f"  +-- Valid records ................ {summary['valid_records']}")
    print(f"  \\-- Invalid / incomplete .......... {summary['invalid_records']}")

    print("\nINVALID RECORDS BREAKDOWN")
    for rule, count in summary["invalid_breakdown"].items():
        print(f"  +-- {INVALID_RULE_LABELS[rule]} ... {count}")

    print("\nBREAKDOWN BY CATEGORY (valid records)")
    for category in VALID_CATEGORIES:
        item = summary["category_breakdown"][category]
        print(
            f"  +-- {category} ... {item['count']}  "
            f"({item['percentage']:.1f}%)"
        )

    print("\nBREAKDOWN BY STATUS (valid records)")
    for status in VALID_STATUSES:
        item = summary["status_breakdown"][status]
        print(f"  +-- {status} ... {item['count']}  ({item['percentage']:.1f}%)")

    satisfaction = summary["satisfaction"]
    print("\nSATISFACTION INDEX (closed cases)")
    print(
        f"  Scored cases: {satisfaction['scored_cases']} "
        f"of {satisfaction['closed_cases']}"
    )
    print(f"  Average score: {satisfaction['average_score']:.2f} / 5.00")
    score_labels = {
        1: "Very dissatisfied",
        2: "Dissatisfied",
        3: "Neutral",
        4: "Satisfied",
        5: "Very satisfied",
    }
    for score in range(1, 6):
        print(
            f"  +-- Score {score} ({score_labels[score]}) ... "
            f"{satisfaction['distribution'][score]}"
        )
    print("\n" + "=" * 60)


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Validate and summarize a Brasaland incident CSV."
    )
    parser.add_argument("csv_path", type=Path, help="Path to the UTF-8 incident CSV file")
    return parser.parse_args()


def main() -> int:
    args = parse_args()
    try:
        with args.csv_path.open("r", encoding="utf-8-sig", newline="") as source:
            summary = analyze_incidents(source, source_file=args.csv_path.name)
    except OSError:
        print("Error: Could not read the CSV. Check the file and permissions, then try again.", file=sys.stderr)
        return 1
    except CSVFormatError as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 1

    print_summary(summary)
    try:
        answer = input("Export results to CSV? [y / n]: ").strip().lower()
    except EOFError:
        print("No export requested; input is unavailable.", file=sys.stderr)
        answer = ""
    if answer in {"y", "yes"}:
        output_path = Path.cwd() / "results.csv"
        try:
            output_path.write_text(export_results_csv(summary), encoding="utf-8")
        except OSError:
            print("Error: Could not write results.csv. Check the directory permissions and try again.", file=sys.stderr)
            return 1
        print(f"Results exported to {output_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
