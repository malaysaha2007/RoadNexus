# RoadNexus

Open two Windows terminals in the RoadNexus folder. Keep both open while using the app.

## Terminal 1 · FastAPI

```powershell
cd backend
.\venv\Scripts\python.exe -m uvicorn main:app --host 0.0.0.0 --port 8010
```

Check http://127.0.0.1:8010/health. The API connects to local PostgreSQL 18 on port 5432 using the roadnexus_api role and Windows-encrypted backend/.pg-app.bin. Run it under the Windows account that performed the migration. The frontend expects port 8010.

## Terminal 2 · Expo

```cmd
cd frontend
npx expo start
```

Scan the QR code with a compatible Expo client on the same trusted Wi-Fi, or press W for web. These development servers use unencrypted HTTP. Use test data only. For desktop-only access, use --host 127.0.0.1 for Uvicorn and add --localhost to the Expo command.

Press Ctrl+C in each terminal to stop both servers.

## Data and scope

Only when configuring or changing the Gmail sender, run ` .\venv\Scripts\python.exe mailer.py ` from the backend directory. Enter your dedicated Gmail address and Google App Password in the terminal. Setup checks SMTP login over STARTTLS and saves the credentials under backend/.gmail.bin using Windows user encryption. Run the API as the same Windows user. Never commit or share these files.

Choose Sign in for an existing account. An unknown address opens Create account with that address filled in. This makes account existence visible to people who enter an email address. Registration collects personal details, up to five emergency contacts, vehicle details and addresses before sending a code. Verification saves the profile and links any unclaimed activity from the original device or browser storage. The suggested name comes from the email spelling and can be edited. The sign-in email stays fixed.

Tap the Home avatar or open Vehicle and contacts in Settings to view the profile. Select Edit to change details. The sign-in email stays locked. Confirm changes sends a five-minute code to that address. Verify and save applies the exact changes submitted from that session. Cancel leaves the saved profile unchanged. If you revise a pending edit, request a fresh code for the new details.

The primary emergency contact needs both a phone and an email. Additional contacts can provide either. Mobile numbers use the Indian ten-digit format. Profile photos are optional and stored as compressed JPEGs. Use test details only on this development server.

Codes expire after five minutes or a backend restart. Use one API worker. A fresh send replaces the previous code. Resends require 60 seconds. Five wrong guesses lock the code until expiration. Delivery caps are five per address per hour and 400 total in a rolling day. Gmail may impose lower limits.

After the first OTP login, the app restores its signed session on launch. Successful authenticated requests, including reopening the app, renew the seven-day inactivity window. After seven inactive days, sign in by email again. Settings > Sign out revokes the session. Native clients use SecureStore and web clients use an HttpOnly cookie. Keep the same browser origin. The backend stores the Windows-encrypted signing key beside the SQLite database in a .jwt-key file. Deleting this file invalidates existing sessions. Use HTTPS outside local development.

## Optional mobile App Lock

In Settings > App Security, turn on App Lock and confirm a six-digit RoadNexus PIN. Enable biometric unlock separately to use an enrolled fingerprint or supported face recognition. The device checks biometrics. App Lock stores its PIN verifier and attempt delays in SecureStore on this device for this account. After five incorrect PIN attempts the delay starts at 30 seconds and increases with further failures.

The app locks when backgrounded and before restoring a saved login. When biometric unlock is enabled, the system prompt opens automatically once per lock. Cancel or press Back to enter the app PIN. Choose Use biometrics to retry. Lock now lets you test it immediately. To reset a forgotten PIN, select Forgot PIN, confirm sign-out and sign back in with the same email and a new OTP. Then set a new PIN. The seven-day session limit and profile-change email verification still apply.

App Lock is available on Android and iOS. Use a new development build for native module or Face ID permission changes. Face ID is unavailable in Expo Go. Web login is unchanged.

PostgreSQL database roadnexus stores verified accounts in public.users. Emails are unique. Phone numbers may be shared or absent for older accounts. Full profiles including vehicles and contacts, preferences, activity, attachments and authentication data live in the roadnexus_app schema. The other public tables are separate from these app records. Keep the original SQLite file and backups private. They are snapshots and no longer receive writes.

The one-time backend/migrate.py script expects an existing SQLite database and the original empty RoadNexus public schema with users_phone_key. Stop the API before importing. Run backend/pg_config.py with the backend Python interpreter to authorize setup locally, then backend/migrate.py for a rollback rehearsal and backend/migrate.py --apply for the import. Remove backend/.pg-admin.bin after setup. Do not rerun the import on a configured installation. In-flight OTPs expire on restart. Legacy setups and attempts remain in the SQLite backup.

 Reports accept five files up to 25 MB combined. Dashboard shows the latest 50 entries and attachment counts. Help records are private logs. No dispatch, contact notifications, vehicle telemetry, live sharing or hazard monitoring is connected.

## Maintenance

The installed Windows environment uses Node 22 and Python 3.10. To restore dependencies if needed, run npm ci in frontend and install backend/requirements.txt into a Python virtual environment at backend/venv.

```powershell
backend/venv/Scripts/python.exe backend/smoke.py
Set-Location frontend
npx.cmd tsc --noEmit
npx.cmd expo lint
```

The smoke test uses a simulated inbox, an isolated PostgreSQL schema and port 18019. Run backend/pg_config.py with the backend interpreter before testing to authorize temporary schema creation, then remove backend/.pg-admin.bin after testing.


## AI road reports

See [Reporting setup and testing](REPORTING.md) for the one-time reporting migration, model downloads, camera review workflow, and Raspberry Pi pairing. New incident reports and drafts use the public schema. Attachment bytes and dashboard history stay in roadnexus_app.
