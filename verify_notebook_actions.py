import requests
import json
import os
import time

# Configuration
PORT = int(os.environ.get("AI_BRIDGE_PORT", "3000"))
BASE_URL = f"http://127.0.0.1:{PORT}"
# Attempt to read token from environment variable or use a manual placeholder
AUTH_TOKEN = os.environ.get("AI_BRIDGE_TOKEN", "YOUR_TOKEN_HERE")

def print_status(message, status="INFO"):
    print(f"[{status}] {message}")

def check_connection():
    try:
        response = requests.get(
            f"{BASE_URL}/verify",
            headers={"Authorization": f"Bearer {AUTH_TOKEN}"}
        )
        if response.status_code == 200:
            print_status("Connection successful!", "SUCCESS")
            return True
        else:
            print_status(f"Connection failed: {response.status_code} {response.text}", "ERROR")
            return False
    except requests.exceptions.ConnectionError:
        print_status("Could not connect to AI Bridge Server. Is the extension running?", "ERROR")
        return False

def check_health():
    try:
        response = requests.get(f"{BASE_URL}/health")
        if response.status_code == 200:
            data = response.json()
            print_status(f"Server Health: OK (Version: {data.get('version')})", "SUCCESS")
            return True
        else:
            print_status(f"Health check failed: {response.status_code}", "ERROR")
            return False
    except Exception as e:
        print_status(f"Health check error: {e}", "ERROR")
        return False

def execute_action(action, args=None):
    url = f"{BASE_URL}/execute"
    payload = {"action": action}
    if args:
        payload["args"] = args
    
    try:
        response = requests.post(
            url,
            json=payload,
            headers={"Authorization": f"Bearer {AUTH_TOKEN}"}
        )
        if response.status_code == 200:
            print_status(f"Action '{action}' executed successfully.", "SUCCESS")
            return response.json()
        else:
            print_status(f"Action '{action}' failed: {response.text}", "ERROR")
            return None
    except Exception as e:
        print_status(f"Error executing action: {e}", "ERROR")
        return None

def main():
    print_status("Starting AI Bridge Verification (Whitelist Mode)...")
    print_status(f"Using Token: {AUTH_TOKEN}")
    
    if not check_connection():
        print_status("Please ensure the extension is running and the token is correct.", "tips")
        return

    if not check_health():
        return

    # Scenario 1: Information Retrieval
    print("\n--- Scenario 1: Get Active Notebook Info ---")
    info = execute_action("get.active-notebook")
    if info:
        print(json.dumps(info.get("result", {}), indent=2))

    # Scenario 2: Run All Cells and Save
    print("\n--- Scenario 2: Run All and Save ---")
    print_status("Instructing AI to run all cells...")
    
    # 1. Run all cells
    execute_action("notebook.run-all")
    
    # Wait for execution (simulated)
    time.sleep(2) 
    
    # 2. Save the notebook using specific action
    print_status("Instructing AI to save the notebook...")
    execute_action("notebook.save")

    # Scenario 3: Execute Specific Cell and Save
    print("\n--- Scenario 3: Run Specific Cell (Index 4) and Save ---")
    
    # 1. Run specific cell
    # Note: Ensure index 4 exists in your notebook
    print_status("Instructing AI to run cell at index 4...")
    execute_action("notebook.execute-cell", {"start": 4, "end": 5})
    
    # Wait for execution
    time.sleep(1)
    
    # 2. Save again
    print_status("Instructing AI to save the notebook...")
    execute_action("notebook.save")

    # Scenario 5: Execute Selected Cells
    print("\n--- Scenario 5: Execute Selected Cells ---")
    print_status("Note: This relies on the user having cells selected in the UI.")
    execute_action("notebook.execute-selected")
    time.sleep(1)
    execute_action("notebook.save")

    print("\nVerification Script Completed.")

if __name__ == "__main__":
    main()
