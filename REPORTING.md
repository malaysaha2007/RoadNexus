# RoadNexus reporting

## Use the app

Open Report, choose Scan with AI, and start the camera only as a passenger or while safely parked. Allow foreground camera and location access. Keep the road visible. A scan uploads one compressed JPEG and a GPS estimate at a time to the configured FastAPI server. The next check starts about 2.4 seconds after a negative result. Network, GPS and CPU latency add to this interval. Leaving the page or backgrounding the app stops capture. An upload already in progress may finish.

A positive prediction stops scanning and creates a private draft. Keep next photo for review saves a frame even if the detector misses it. Unmatched automatic frames are processed in memory and discarded. Review the original photograph, edit the type, description, coordinates, address and landmark, then save for later, discard, or submit. A score describes the original model prediction, even after edits. The phone's location may differ from the hazard. The native location provider supplies an address when available and permitted. Edited coordinates clear the previous address. Web and offline users can enter it manually.

Manual reporting works without camera permission. Location is required while signed in. Enter signed decimal coordinates and attach up to five files totaling 25 MB. Reports remain pending and do not dispatch help. Do not rely on scans to determine whether a road is safe.

## Local installation

This workspace has already been migrated. For a separate installation, start with the PostgreSQL tables and application schema described in README.md. Run these commands from backend with the project virtual environment. The reporting migration runs once per database. It expects the original public incident tables and roadnexus_app schema.

    .\venv\Scripts\python.exe -m pip install -r requirements.txt
    .\venv\Scripts\python.exe download_models.py
    .\venv\Scripts\python.exe pg_config.py
    .\venv\Scripts\python.exe setup_reports.py
    .\venv\Scripts\python.exe smoke.py
    Remove-Item -LiteralPath .pg-admin.bin

The server uses the restricted application role. Restart it after replacing weights. On the frontend install from the lockfile and start Expo. Use an SDK 58 client with expo-camera available or rebuild your development client. Use an HTTPS server before transmitting real photos, GPS data or device credentials. The existing LAN development URL is HTTP. Use test data there. The draft badge checks every 30 seconds while active and unlocked. Background push delivery is not configured.

## Data and API

The API requires the existing signed-in user for phone actions. POST /reports/analyze accepts multipart image (JPEG up to 8 MB) and payload (JSON containing latitude, longitude, optional captured_at with time zone, capture_id UUID, location_address and keep). An ordinary negative returns {"detected":false}. The draft list omits image bytes. GET /reports/drafts/{id} includes a JPEG data URI for its owner. PUT the same path with incident_type, description, location containing latitude and longitude, location_address and nearby_landmark. DELETE dismisses a pending draft.

POST /reports accepts multipart payload with those same editable fields plus draft_id for a reviewed capture, or repeated media files for a manual report. Submission writes the report, media links, attachment bytes and dashboard activity together in PostgreSQL. The location uses point(longitude, latitude). The source photo is transferred from the draft to roadnexus_app.attachments. A submitted draft cannot be submitted again. Pending drafts stay until discarded or submitted. Activity from before the migration remains on the dashboard.

    SELECT incident_type, capture_source, ai_label, ai_confidence, captured_at,
           location_address, nearby_landmark, status
    FROM public.incident_reports ORDER BY reported_at DESC;

    SELECT id, incident_type, captured_at FROM public.report_drafts
    WHERE report_id IS NULL ORDER BY created_at DESC;

## Raspberry Pi prototype

Pair in Settings and privately provision the one-time camera token. In the future Pi environment configure the Camera Module 3 with rpicam-still, a GPS receiver streaming to local gpsd, Python requests and gpiozero. Set ROADNEXUS_URL to the HTTPS endpoint and ROADNEXUS_PROTOTYPE_TOKEN to the paired token through protected service configuration. The switch client in prototype/capture.py uses BCM 17 by default, configurable with ROADNEXUS_BUTTON. Run python3 prototype/capture.py. A fresh GPS fix, correct system clock and reachable server are required. Camera hardware has not been tested here.

GET /prototypes lists the signed-in user's devices. POST /prototypes provisions a camera. DELETE /prototypes/{id} revokes it. The Pi sends a Bearer camera token to POST /prototypes/capture with the same multipart fields. Reusing the capture UUID prevents duplicate drafts on retry. The prototype can create a draft even without a confident prediction. It cannot read or submit user reports. No photos are queued offline by this sample client.

## Detector scope and validation

The local CPU pipeline uses OpenCV and ONNX Runtime. The installer pins and checksums both exports. Model binaries are excluded from Git.

- [Road hazards YOLOv8n](https://huggingface.co/AbhiChecked/road-hazards-detector) covers potholes, pavement cracks and open manholes.
- [CCTV accident detector](https://huggingface.co/Bumbimsudarat/cctv-accident-detection) provides possible collision labels. Its training perspective may differ substantially from a phone camera. Ordinary cars and bikes are ignored.

Review redistribution terms before release. Both ONNX exports carry AGPL metadata and the repositories have limited documentation. The current heuristic selects one supported high-scoring candidate per frame, with a 0.60 cutoff. Scores across models are uncalibrated. A small check using the first ten images per test class from [taroii/pothole-detection](https://huggingface.co/datasets/taroii/pothole-detection) found seven potholes and no detections in the ten negative examples. This does not measure performance on local roads or establish independence from training data.

For expansion, collect consented examples across road types, weather and lighting. Include hard negatives and split by route and recording session. Train a YOLO detector separately and evaluate per-class precision, recall and false positives on held-out phone and Pi footage. The optional backend/models/custom.onnx accepts a static square RGB Ultralytics detector with names metadata and output [1, 4 + classes, anchors] without NMS. Supported additional labels include roadblock and fallen_tree. No such weights are installed. Traffic queues and breakdowns require contextual evidence such as vehicle tracks over time and human confirmation. Keep them manual until validated.

## Nearby alerts and notifications

For a new installation, run backend/setup_notifications.py after setup_reports.py, then run backend/setup_dashboard.py before smoke.py, while the temporary administrative login is available. These migrations are already applied to the local RoadNexus database.

During signup, allow location while using the app. Camera and native media library permissions are requested for optional scan and attachment features. You can decline them. Web file selection uses the browser picker. On an existing account, sign in and allow location on the location screen. Browsers need localhost or HTTPS and device location enabled.

The app watches location while signed in, unlocked and in the foreground. It checks permission and native service availability every three seconds. A blocking message pauses interaction if location is unavailable. Follow device settings, then return to RoadNexus. Location is never silently enabled. On the web the browser controls when it reports loss of location. Phone and laptop estimates may differ.

Every 12 seconds POST /notifications/sync compares the receiver position to anonymous reports from other accounts within a 500 m great-circle radius. The request body contains latitude and longitude and does not create a receiver location record. Nearby alerts store an approximate distance at first detection. The Home card displays current nearest distance and estimated location accuracy. Pending reports are labeled unverified. The maximum ages are 30 days for potholes, 2 hours for congestion, 6 hours for accidents, and 24 hours for other types. Earlier expiry, rejection, resolution, or disabled sender sharing suppresses the warning. A sender can turn off anonymous sharing in Settings. A receiver can turn off road hazard alerts there.

The Home bell shows the latest 100 active inbox entries, including historical proximity alerts, personal submissions, help logs, pending drafts and other database notifications. PUT /notifications/read accepts an ids array for the current account. Open the dashboard for personal history. No background GPS collection or OS push delivery is enabled.

To test with two users, submit a report on the phone with anonymous hazard sharing enabled. On the laptop, use the second account with road hazard alerts enabled, grant location, and check Home then the bell. If no warning arrives after a refresh, check the browser location estimate and the incident coordinates. Do not use the app while driving.
