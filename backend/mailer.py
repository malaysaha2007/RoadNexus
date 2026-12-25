"""Configure the sender interactively on Windows. Never accept secrets as CLI arguments."""
import getpass
import json
import re
import smtplib
import ssl
import sys
from contextlib import contextmanager
from email.message import EmailMessage
from pathlib import Path

import os
from urllib.request import Request, urlopen

CONFIG = Path(__file__).with_name(".gmail.bin")


@contextmanager
def gmail(address, password):
    with smtplib.SMTP("smtp.gmail.com", 587, timeout=12) as client:
        client.starttls(context=ssl.create_default_context())
        client.login(address, password)
        yield client


def deliver(address, code, *, profile_update=False):
    purpose = "profile update" if profile_update else "sign-in"
    subject = f"Your RoadNexus {purpose} code"
    body = (f"{subject} is {code}. It expires in 5 minutes.\n\n"
            "Never share this code. If you did not request it, ignore this email.")
    if os.getenv("BREVO_API_KEY") or os.name != "nt":
        payload = {"sender": {"name": "RoadNexus", "email": os.environ["ROADNEXUS_SENDER"]},
                   "to": [{"email": address}], "subject": subject, "textContent": body}
        request = Request("https://api.brevo.com/v3/smtp/email", data=json.dumps(payload).encode(),
                          headers={"api-key": os.environ["BREVO_API_KEY"], "Content-Type": "application/json"})
        with urlopen(request, timeout=12) as result:
            if result.status != 201:
                raise RuntimeError("Email delivery failed")
        return
    import win32crypt
    _, raw = win32crypt.CryptUnprotectData(CONFIG.read_bytes(), None, None, None, 1)
    sender, password = json.loads(raw)
    message = EmailMessage()
    message["From"] = f"RoadNexus <{sender}>"
    message["To"] = address
    message["Subject"] = subject
    message.set_content(body)
    with gmail(sender, password) as client:
        client.send_message(message)


def configure():
    import win32crypt
    if not sys.stdin.isatty():
        sys.exit("Run setup directly in a Windows terminal.")
    sender = input("RoadNexus sender Gmail address: ").strip().lower()
    if not re.fullmatch(r"[a-z0-9.]+@gmail\.com", sender):
        sys.exit("Enter a personal Gmail address.")
    password = getpass.getpass("Google App Password (hidden): ").replace(" ", "")
    if len(password) != 16 or not password.isascii():
        sys.exit("Expected a 16-character Google App Password.")
    try:
        with gmail(sender, password):
            pass
    except smtplib.SMTPAuthenticationError:
        sys.exit("Google rejected the login. Check the sender and its App Password.")
    except (OSError, smtplib.SMTPException):
        sys.exit("Could not reach Gmail securely. Check your connection and try again.")
    encrypted = win32crypt.CryptProtectData(json.dumps([sender, password]).encode(),
                                           "RoadNexus Gmail", None, None, None, 1)
    temp = CONFIG.with_suffix(".tmp")
    temp.write_bytes(encrypted)
    temp.replace(CONFIG)
    print("Gmail verified and saved for this Windows user. You can now request an OTP.")


if __name__ == "__main__":
    configure()
