#!/usr/bin/env python3
import os
import csv
import json
import time
import urllib.request
import urllib.parse
import urllib.error
import xml.etree.ElementTree as ET

# Configuration
WORKSPACE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CSV_PATH = os.path.join(WORKSPACE_DIR, 'games.csv')
CACHE_DIR = os.path.join(WORKSPACE_DIR, 'data')
CACHE_PATH = os.path.join(CACHE_DIR, 'bgg_cache.json')
OUTPUT_PATH = os.path.join(WORKSPACE_DIR, 'games.json')
ENV_PATH = os.path.join(WORKSPACE_DIR, '.env')

def load_env():
    """Load environment variables from .env file manually to avoid dependencies."""
    env = {}
    if os.path.exists(ENV_PATH):
        with open(ENV_PATH, 'r', encoding='utf-8') as f:
            for line in f:
                line = line.strip()
                if line and not line.startswith('#'):
                    parts = line.split('=', 1)
                    if len(parts) == 2:
                        key = parts[0].strip()
                        val = parts[1].strip().strip('"').strip("'")
                        env[key] = val
    return env

def get_api_key():
    """Get BGG API key from env or system environment."""
    env = load_env()
    return os.environ.get('BGG_API_KEY') or env.get('BGG_API_KEY', '')

def load_cache():
    """Load caching data for BGG requests."""
    if not os.path.exists(CACHE_DIR):
        os.makedirs(CACHE_DIR, exist_ok=True)
    if os.path.exists(CACHE_PATH):
        try:
            with open(CACHE_PATH, 'r', encoding='utf-8') as f:
                return json.load(f)
        except Exception as e:
            print(f"Error reading cache: {e}. Starting with empty cache.")
    return {}

def save_cache(cache):
    """Save caching data to prevent redundant requests."""
    try:
        with open(CACHE_PATH, 'w', encoding='utf-8') as f:
            json.dump(cache, f, indent=2, ensure_ascii=False)
    except Exception as e:
        print(f"Error saving cache: {e}")

def make_bgg_request(url, api_key, retries=3):
    """Make an authorized request to BGG XML API2 with retry logic."""
    headers = {
        'User-Agent': 'DoisDadosDeConversa-LibraryBuilder/1.0'
    }
    if api_key:
        headers['Authorization'] = f'Bearer {api_key}'
    
    req = urllib.request.Request(url, headers=headers)
    
    for attempt in range(retries):
        try:
            with urllib.request.urlopen(req) as response:
                status = response.status
                if status == 200:
                    return response.read()
                elif status == 202:
                    # BGG XML API2 returns 202 if it's processing the request (needs time to generate)
                    print(f"BGG returned 202 (Processing). Retrying in 4 seconds... (Attempt {attempt+1}/{retries})")
                    time.sleep(4)
                else:
                    print(f"Unexpected HTTP status {status} from BGG API. Retrying...")
                    time.sleep(3)
        except urllib.error.HTTPError as e:
            if e.code == 429:
                print(f"Rate limited by BGG (429). Waiting 6 seconds... (Attempt {attempt+1}/{retries})")
                time.sleep(6)
            elif e.code == 503:
                print(f"BGG Service Unavailable (503). Waiting 5 seconds... (Attempt {attempt+1}/{retries})")
                time.sleep(5)
            elif e.code == 401:
                print("Unauthorized (401). Please verify your BGG_API_KEY in .env.")
                raise e
            else:
                print(f"HTTP Error {e.code}: {e.reason}. Retrying...")
                time.sleep(3)
        except Exception as e:
            print(f"Connection error: {e}. Retrying...")
            time.sleep(3)
            
    raise Exception(f"Failed to fetch data from BGG after {retries} attempts.")

def search_bgg_id(game_name, api_key):
    """Search BGG for a game name and return the ID of the first match."""
    print(f"Searching BGG for game: '{game_name}'...")
    query_encoded = urllib.parse.quote(game_name)
    url = f"https://boardgamegeek.com/xmlapi2/search?query={query_encoded}&type=boardgame"
    
    try:
        xml_data = make_bgg_request(url, api_key)
        root = ET.fromstring(xml_data)
        items = root.findall('item')
        if items:
            # Get first exact match or first result
            first_item = items[0]
            bgg_id = first_item.attrib.get('id')
            matched_name = first_item.find('name').attrib.get('value')
            print(f"Found match: '{matched_name}' with BGG ID: {bgg_id}")
            return bgg_id
        else:
            print(f"No results found for search '{game_name}'")
            return None
    except Exception as e:
        print(f"Error searching BGG for '{game_name}': {e}")
        return None

def fetch_game_details(bgg_id, api_key):
    """Fetch complete game details from BGG XML API2 Thing endpoint."""
    print(f"Fetching details for BGG ID: {bgg_id}...")
    url = f"https://boardgamegeek.com/xmlapi2/thing?id={bgg_id}&stats=1"
    
    try:
        xml_data = make_bgg_request(url, api_key)
        root = ET.fromstring(xml_data)
        item = root.find('item')
        if item is None:
            return None
        
        # Primary Name
        name_elem = item.find("name[@type='primary']")
        name = name_elem.attrib.get('value') if name_elem is not None else "Unknown"
        
        # Thumbnail and Image
        thumbnail = item.find('thumbnail').text if item.find('thumbnail') is not None else ""
        image = item.find('image').text if item.find('image') is not None else ""
        
        # Description
        description = item.find('description').text if item.find('description') is not None else ""
        
        # Player counts
        min_players = item.find('minplayers').attrib.get('value') if item.find('minplayers') is not None else "0"
        max_players = item.find('maxplayers').attrib.get('value') if item.find('maxplayers') is not None else "0"
        
        # Difficulty (average weight from stats, 1 to 5 scale)
        difficulty_weight = "0.0"
        stats = item.find('statistics')
        if stats is not None:
            ratings = stats.find('ratings')
            if ratings is not None:
                weight = ratings.find('averageweight')
                if weight is not None:
                    difficulty_weight = weight.attrib.get('value', '0.0')
                    
        return {
            'bgg_id': bgg_id,
            'bgg_name': name,
            'thumbnail': thumbnail,
            'image': image,
            'description': description,
            'bgg_min_players': min_players,
            'bgg_max_players': max_players,
            'bgg_weight': round(float(difficulty_weight), 2) if difficulty_weight else 0.0
        }
    except Exception as e:
        print(f"Error fetching details for ID {bgg_id}: {e}")
        return None

def main():
    api_key = get_api_key()
    if not api_key:
        print("WARNING: BGG_API_KEY is empty or not set. Standard public API endpoints will be queried,")
        print("but BGG XML API2 may reject requests without Bearer authorization as of late 2025.")
        print("Please configure BGG_API_KEY in your .env file to prevent auth issues.")
        
    if not os.path.exists(CSV_PATH):
        print(f"CSV file not found at {CSV_PATH}. Creating standard template.")
        with open(CSV_PATH, 'w', encoding='utf-8') as f:
            f.write("name,owner,players,difficulty,bgg_id\n")
        print("Please populate games.csv and run again.")
        return

    # Load cache
    cache = load_cache()
    
    enriched_games = []
    
    print(f"Reading games list from {CSV_PATH}...")
    with open(CSV_PATH, 'r', encoding='utf-8') as f:
        reader = csv.DictReader(f)
        for row in reader:
            name = row.get('name', '').strip()
            owner = row.get('owner', '').strip()
            csv_players = row.get('players', '').strip()
            csv_difficulty = row.get('difficulty', '').strip()
            bgg_id = row.get('bgg_id', '').strip()
            
            if not name:
                continue
                
            print(f"\n--- Processing: {name} (Owner: {owner}) ---")
            
            # 1. Determine BGG ID
            if not bgg_id:
                # Search cache first
                cache_id_key = f"search_cache:{name.lower()}"
                if cache_id_key in cache:
                    bgg_id = cache[cache_id_key]
                    print(f"Found BGG ID in search cache: {bgg_id}")
                else:
                    # Search BGG API
                    bgg_id = search_bgg_id(name, api_key)
                    if bgg_id:
                        cache[cache_id_key] = bgg_id
                        save_cache(cache)
                        time.sleep(1.0) # Respect rate limits after search
            
            # 2. Get game details (BGG or cache)
            bgg_details = None
            if bgg_id:
                if bgg_id in cache:
                    print(f"Loading details from cache for ID: {bgg_id}")
                    bgg_details = cache[bgg_id]
                else:
                    bgg_details = fetch_game_details(bgg_id, api_key)
                    if bgg_details:
                        cache[bgg_id] = bgg_details
                        save_cache(cache)
                        time.sleep(1.0) # Respect rate limits after thing fetch
            
            # 3. Build enriched record
            game_record = {
                'name': name,
                'owner': owner,
                'players_custom': csv_players,
                'difficulty_custom': csv_difficulty,
                'bgg_id': bgg_id,
                'description': '',
                'thumbnail': '',
                'image': '',
                'players_bgg': '',
                'difficulty_bgg': '0.0'
            }
            
            if bgg_details:
                # Use official name if ours was slightly off, or keep ours
                game_record['bgg_name'] = bgg_details.get('bgg_name')
                game_record['description'] = bgg_details.get('description', '')
                game_record['thumbnail'] = bgg_details.get('thumbnail', '')
                game_record['image'] = bgg_details.get('image', '')
                
                min_p = bgg_details.get('bgg_min_players', '0')
                max_p = bgg_details.get('bgg_max_players', '0')
                if min_p and max_p:
                    game_record['players_bgg'] = f"{min_p}-{max_p}" if min_p != max_p else min_p
                
                game_record['difficulty_bgg'] = str(bgg_details.get('bgg_weight', '0.0'))
                
            enriched_games.append(game_record)

    # Write final frontend JSON
    print(f"\nWriting {len(enriched_games)} games to final JSON output: {OUTPUT_PATH}")
    with open(OUTPUT_PATH, 'w', encoding='utf-8') as f:
        json.dump(enriched_games, f, indent=2, ensure_ascii=False)
        
    print("Done! Enriched games data compiled successfully.")

if __name__ == '__main__':
    main()
