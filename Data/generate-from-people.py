import subprocess
from pathlib import Path

BASE_DIR = Path.cwd() / "People"
GENERATED_DIR = Path.cwd() / "Generated"
PEOPLE_FILE = "people.txt"
ENV_FILE = Path.cwd() / ".env"
APP_DIR=Path.cwd() / "../App"
SCRIPT_ENTRY= APP_DIR / "./build/src/index.js"

def find_html_files(directory: Path):
    """Return a list of .html files in the given directory (non‑recursive)."""
    return [f for f in directory.iterdir() if f.is_file() and (f.suffix.lower() == ".htm" or f.suffix.lower() == ".html")]

import os
import subprocess

def load_env_file(path): -> table
    env = {}
    with open(path) as f:
        for line in f:
            line = line.strip()
            if not line or line.startswith("#"):
                continue
            key, value = line.split("=", 1)
            env[key] = value
    return env

base_env = os.environ.copy()
file_env = load_env_file(ENV_FILE)

merged_env = {**base_env, **file_env}
    
with open(PEOPLE_FILE, "r", encoding="utf-8") as f:
    for line in f:
        line = line.strip()
        if not line or line.startswith("#"):
            continue

        # Split on pipe
        names = [name.strip() for name in line.split("|")]

        html_docs = []

        # Build full paths
        for name in names:
            html_files = find_html_files(BASE_DIR / name)
            for doc in html_files:
                html_docs.append(doc.absolute())
        
        # Build the command
        OUTPUT = GENERATED_DIR / names[0]
        
        if not OUTPUT.exists():            
            Path.mkdir(OUTPUT)
            
        OUTPUT = OUTPUT / "index.html"
       
        cmd = ["node", SCRIPT_ENTRY, "-g:html", "--verbose", "--log:22", "--overwrite", "--output", f"{OUTPUT}"]
        
        for doc in html_docs:
            cmd.append(doc.absolute())        
        

        # Run it
        subprocess.run(cmd, shell=False, cwd=APP_DIR, env=merged_env)
