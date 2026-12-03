
import pandas as pd
from datetime import date, timedelta

# Inventory policy
TARGET_STOCK_MONTHS = 2
EXPIRY_WARNING_DAYS = 30


def load_inventory(file_path="data/inventory.csv"):
    """Load inventory data from CSV."""

    try:
        df = pd.read_csv(file_path)

        required_columns = [
            "product_id",
            "product_name",
            "category",
            "current_stock",
            "monthly_sales",
            "purchase_price",
            "selling_price",
            "expiry_date"
        ]

        missing = [
            col for col in required_columns
            if col not in df.columns
        ]

        if missing:
            raise ValueError(
                f"Missing columns: {', '.join(missing)}"
            )

        numeric_columns = [
            "current_stock",
            "monthly_sales",
            "purchase_price",
            "selling_price"
        ]

        for col in numeric_columns:
            df[col] = pd.to_numeric(df[col], errors="coerce")

        if df[numeric_columns].isna().any().any():
            raise ValueError("Invalid or missing numeric inventory values.")

        if (df[numeric_columns] < 0).any().any():
            raise ValueError("Inventory values cannot be negative.")

        df["expiry_date"] = pd.to_datetime(
            df["expiry_date"], errors="coerce"
        )

        return df

    except Exception as e:
        print("Inventory loading error:", e)
        return None


def analyze_inventory(df):
    """Calculate stock coverage and excess stock."""

    results = []

    for _, row in df.iterrows():

        stock = row["current_stock"]
        sales = row["monthly_sales"]

        if sales > 0:
            coverage = stock / sales
        else:
            coverage = None

        target_stock = sales * TARGET_STOCK_MONTHS

        excess = max(0, stock - target_stock)

        if sales == 0 and stock > 0:
            status = "No Recent Sales"
        elif excess > 0:
            status = "Excess Stock"
        else:
            status = "Healthy Stock"

        results.append({
            "product_name": row["product_name"],
            "current_stock": int(stock),
            "monthly_sales": int(sales),
            "stock_coverage_months": (
                round(coverage, 2) if coverage is not None else None
            ),
            "target_stock": int(target_stock),
            "excess_stock": int(excess),
            "excess_value": round(
                excess * row["purchase_price"], 2
            ),
            "status": status
        })

    return results


def detect_excess_stock(df):
    """Identify products with potential excess inventory."""

    analysis = analyze_inventory(df)

    return [
        item for item in analysis
        if item["excess_stock"] > 0
    ]


def calculate_stock_value(df):
    """Calculate total inventory purchase value."""

    total_value = (
        df["current_stock"] * df["purchase_price"]
    ).sum()

    return round(float(total_value), 2)


def check_expiry_risk(df):
    """Identify expired and soon-to-expire products."""

    today = pd.Timestamp(date.today())
    warning_date = today + timedelta(
        days=EXPIRY_WARNING_DAYS
    )

    results = []

    for _, row in df.iterrows():

        expiry = row["expiry_date"]

        if pd.isna(expiry):
            continue

        if expiry < today:
            risk = "Expired"
        elif expiry <= warning_date:
            risk = "Expiring Soon"
        else:
            continue

        results.append({
            "product_name": row["product_name"],
            "current_stock": int(row["current_stock"]),
            "expiry_date": expiry.strftime("%Y-%m-%d"),
            "risk": risk
        })

    return results


def generate_recommendations(df):
    """Generate basic inventory recovery recommendations."""

    analysis = analyze_inventory(df)
    recommendations = []

    for item in analysis:

        if item["status"] == "No Recent Sales":
            action = (
                "Review demand, investigate why sales stopped, "
                "and consider a stock transfer or supplier return."
            )

        elif item["excess_stock"] > 0:
            action = (
                "Consider promotional discounts, product bundles, "
                "or transferring stock to a higher-demand store."
            )

        else:
            action = "Maintain current stock and monitor sales."

        recommendations.append({
            "product_name": item["product_name"],
            "status": item["status"],
            "excess_stock": item["excess_stock"],
            "recommendation": action
        })

    return recommendations


def get_inventory_summary(df):
    """Generate an overall inventory summary."""

    analysis = analyze_inventory(df)

    return {
        "total_products": len(df),
        "total_stock_units": int(df["current_stock"].sum()),
        "total_inventory_value": calculate_stock_value(df),
        "excess_products": len([
            x for x in analysis
            if x["excess_stock"] > 0
        ]),
        "no_recent_sales_products": len([
            x for x in analysis
            if x["status"] == "No Recent Sales"
        ]),
        "total_excess_units": sum(
            x["excess_stock"] for x in analysis
        ),
        "total_excess_value": round(
            sum(x["excess_value"] for x in analysis), 2
        )
    }
