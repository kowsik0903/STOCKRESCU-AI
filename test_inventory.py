
from inventory_tools import (
    load_inventory,
    analyze_inventory,
    detect_excess_stock,
    calculate_stock_value,
    check_expiry_risk,
    generate_recommendations,
    get_inventory_summary
)

# Load inventory
df = load_inventory()

if df is not None:

    print("\n========== STOCKRESCUE ==========")

    print("\n1. INVENTORY SUMMARY")
    print(get_inventory_summary(df))

    print("\n2. STOCK ANALYSIS")
    for item in analyze_inventory(df):
        print(item)

    print("\n3. EXCESS STOCK")
    for item in detect_excess_stock(df):
        print(item)

    print("\n4. EXPIRY RISKS")
    for item in check_expiry_risk(df):
        print(item)

    print("\n5. RECOVERY RECOMMENDATIONS")
    for item in generate_recommendations(df):
        print(item)

    print("\n6. TOTAL INVENTORY VALUE")
    print("Rs.", calculate_stock_value(df))

    print("\nSTOCKRESCUE ANALYSIS COMPLETED!")
