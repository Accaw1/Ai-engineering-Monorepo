"""
Safe snippet for basic pandas cleaning. Copy and adapt for your dataset.
Run: python pandas_clean.py  (ensure pandas is installed)
"""
import sys


def main() -> int:
    try:
        import pandas as pd
    except ModuleNotFoundError as exc:
        if exc.name != "pandas":
            raise
        print("Error: pandas is required. Install it in your Python environment and try again.", file=sys.stderr)
        return 1

    try:
        df = pd.read_csv("data.csv")
    except (OSError, UnicodeError, pd.errors.EmptyDataError, pd.errors.ParserError):
        print("Error: Could not read data.csv. Check that it is a valid, non-empty UTF-8 CSV and try again.", file=sys.stderr)
        return 1

    print("df_shape", df.shape)
    df = df.dropna(axis=1, how="all")
    print("df_shape_after_drop_all_null_cols", df.shape)
    df.columns = df.columns.str.strip().str.lower().str.replace(" ", "_")
    before = len(df)
    df = df.drop_duplicates()
    print("rows_dropped_duplicates", before - len(df))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
