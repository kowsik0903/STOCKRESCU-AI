
import os
import json

from groq import Groq
from dotenv import load_dotenv

from inventory_tools import (
    load_inventory,
    analyze_inventory,
    detect_excess_stock,
    calculate_stock_value,
    check_expiry_risk,
    generate_recommendations,
    get_inventory_summary
)

# ==========================================
# 1. LOAD ENVIRONMENT VARIABLES
# ==========================================

load_dotenv()

API_KEY = os.getenv("GROQ_API_KEY")
MODEL = os.getenv(
    "GROQ_MODEL",
    "llama-3.3-70b-versatile"
)

if not API_KEY:
    raise ValueError("GROQ_API_KEY is missing in .env")

client = Groq(api_key=API_KEY)


# ==========================================
# 2. LOAD INVENTORY
# ==========================================

df = load_inventory()

if df is None:
    raise ValueError("Could not load inventory.csv")


# ==========================================
# 3. DEFINE INVENTORY TOOLS
# ==========================================

def tool_inventory_summary():
    return get_inventory_summary(df)


def tool_analyze_inventory():
    return analyze_inventory(df)


def tool_detect_excess_stock():
    return detect_excess_stock(df)


def tool_calculate_stock_value():
    return {
        "total_inventory_value": calculate_stock_value(df)
    }


def tool_check_expiry():
    return check_expiry_risk(df)


def tool_recommendations():
    return generate_recommendations(df)


# ==========================================
# 4. TOOL DEFINITIONS FOR GROQ
# ==========================================

tools = [
    {
        "type": "function",
        "function": {
            "name": "get_inventory_summary",
            "description": "Get total products, stock units, inventory value, excess products and excess stock value.",
            "parameters": {
                "type": "object",
                "properties": {},
                "required": []
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "analyze_inventory",
            "description": "Analyse all products including stock coverage, target stock, excess units and excess value.",
            "parameters": {
                "type": "object",
                "properties": {},
                "required": []
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "detect_excess_stock",
            "description": "Find all products with potential excess inventory.",
            "parameters": {
                "type": "object",
                "properties": {},
                "required": []
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "calculate_stock_value",
            "description": "Calculate the total purchase value of current inventory.",
            "parameters": {
                "type": "object",
                "properties": {},
                "required": []
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "check_expiry",
            "description": "Find expired products and products expiring within the next 30 days.",
            "parameters": {
                "type": "object",
                "properties": {},
                "required": []
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "generate_recommendations",
            "description": "Generate inventory recovery recommendations for every product.",
            "parameters": {
                "type": "object",
                "properties": {},
                "required": []
            }
        }
    }
]


# ==========================================
# 5. MAP TOOLS TO PYTHON FUNCTIONS
# ==========================================

available_functions = {
    "get_inventory_summary": tool_inventory_summary,
    "analyze_inventory": tool_analyze_inventory,
    "detect_excess_stock": tool_detect_excess_stock,
    "calculate_stock_value": tool_calculate_stock_value,
    "check_expiry": tool_check_expiry,
    "generate_recommendations": tool_recommendations
}


# ==========================================
# 6. AI AGENT SYSTEM INSTRUCTIONS
# ==========================================

system_prompt = """
You are STOCKRESCUE, an intelligent inventory recovery AI agent.

Your responsibilities:

1. Analyse business inventory.
2. Identify excess and slow-moving products.
3. Explain stock coverage and inventory value.
4. Identify expiry risks.
5. Recommend practical inventory recovery strategies.
6. Help businesses reduce inventory waste.

IMPORTANT RULES:

- Use inventory tools to obtain actual inventory data.
- Never invent product quantities or financial values.
- Clearly distinguish excess stock value from actual financial loss.
- Explain results in simple business language.
- Recommend discounts, bundles, stock transfers and supplier returns
  when appropriate.
- Do not claim a recommendation has been executed.
- The inventory target policy is two months of sales.
- If information is unavailable, clearly say so.
"""


# ==========================================
# 7. AI AGENT EXECUTION
# ==========================================

def ask_stockrescue(user_question):

    messages = [
        {
            "role": "system",
            "content": system_prompt
        },
        {
            "role": "user",
            "content": user_question
        }
    ]

    max_iterations = 5

    for _ in range(max_iterations):

        response = client.chat.completions.create(
            model=MODEL,
            messages=messages,
            tools=tools,
            tool_choice="auto",
            temperature=0.2
        )

        assistant_message = response.choices[0].message

        # Check whether AI wants to call a tool
        if not assistant_message.tool_calls:

            return assistant_message.content or "No response generated."

        # Add AI tool request to conversation
        messages.append(
            assistant_message.model_dump(exclude_none=True)
        )

        # Execute requested tools
        for tool_call in assistant_message.tool_calls:

            function_name = tool_call.function.name

            try:
                function_args = json.loads(
                    tool_call.function.arguments or "{}"
                )

                if function_args:
                    raise ValueError("Unexpected tool arguments.")

                function_to_call = available_functions.get(
                    function_name
                )

                if function_to_call is None:
                    raise ValueError("Unknown tool requested.")

                print(f"\n[STOCKRESCUE TOOL] Executing: {function_name}")

                result = function_to_call()

                tool_result = {
                    "success": True,
                    "data": result
                }

            except Exception as error:

                tool_result = {
                    "success": False,
                    "error": str(error)
                }

            # Return tool result to Groq
            messages.append({
                "role": "tool",
                "tool_call_id": tool_call.id,
                "name": function_name,
                "content": json.dumps(tool_result)
            })

    return "The agent reached its tool-call limit. Please try a simpler question."


# ==========================================
# 8. CHAT INTERFACE
# ==========================================

def main():

    print("\n====================================")
    print("       STOCKRESCUE AI AGENT")
    print("====================================")

    print("Inventory loaded successfully!")
    print("Ask questions about your inventory.")
    print("Type 'exit' to stop.\n")

    while True:

        user_question = input("You: ").strip()

        if user_question.lower() in ["exit", "quit", "bye"]:
            print("\nSTOCKRESCUE: Thank you!")
            break

        if not user_question:
            continue

        try:
            answer = ask_stockrescue(user_question)

            print("\nSTOCKRESCUE AI:")
            print(answer)
            print("\n" + "-" * 50)

        except Exception as error:
            print("\nAgent Error:", error)


if __name__ == "__main__":
    main()
