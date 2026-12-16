"""Raspberry Pi switch client. Requires gpsd, rpicam-still, gpiozero and requests."""
import json
import os
import socket
import subprocess
import time
import uuid
from datetime import datetime, timezone


def fix():
    deadline = time.monotonic()+12
    with socket.create_connection(("127.0.0.1",2947),timeout=4) as sock:
        sock.sendall(b'?WATCH={"enable":true,"json":true};\n')
        with sock.makefile("r") as lines:
            for line in lines:
                if time.monotonic()>deadline:
                    break
                item = json.loads(line)
                if item.get("class")!="TPV" or item.get("mode",0)<2:
                    continue
                if not all(k in item for k in ("time","lat","lon")):
                    continue
                stamp = datetime.fromisoformat(item["time"].replace("Z","+00:00"))
                if abs((datetime.now(timezone.utc)-stamp).total_seconds()) < 5:
                    return item["lat"],item["lon"]
    raise TimeoutError("No recent GPS fix")


def capture(url,token):
    import requests
    lat,lon = fix()
    stamp = datetime.now(timezone.utc).isoformat()
    jpeg = subprocess.check_output(["rpicam-still","--nopreview","--timeout","800",
                                    "--width","1280","--height","960","--encoding","jpg","-o","-"],timeout=12)
    payload = json.dumps(dict(capture_id=str(uuid.uuid4()),captured_at=stamp,latitude=lat,longitude=lon))
    for attempt in range(2):
        try:
            response = requests.post(url+"/prototypes/capture",headers={"Authorization":"Bearer "+token},
                                     data={"payload":payload},files={"image":("frame.jpg",jpeg,"image/jpeg")},
                                     timeout=(5,45),allow_redirects=False)
            if response.status_code != 200:
                raise RuntimeError(f"Capture declined ({response.status_code})")
            print("Draft available for review",response.json()["id"])
            return
        except (requests.Timeout,requests.ConnectionError):
            if attempt:
                raise
            time.sleep(2)


if __name__ == "__main__":
    from gpiozero import Button
    url = os.environ["ROADNEXUS_URL"].rstrip("/")
    if not url.startswith("https://"):
        raise SystemExit("Configure an HTTPS RoadNexus endpoint first")
    token = os.environ["ROADNEXUS_PROTOTYPE_TOKEN"]
    with Button(int(os.getenv("ROADNEXUS_BUTTON","17")),bounce_time=0.15) as button:
        while True:
            button.wait_for_press()
            try:
                capture(url,token)
            except Exception as error:
                print("Could not confirm capture. Check the draft inbox.",type(error).__name__)
            button.wait_for_release()
