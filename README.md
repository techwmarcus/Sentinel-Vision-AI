# Sentinel Vision AI

Sentinel Vision AI is a portable browser-based video intelligence application.
It captures frames from a live browser camera, sends compressed JPEGs to a
FastAPI WebSocket endpoint, blurs faces in memory, and returns real YOLO
detections and per-camera ByteTrack IDs for display over the live preview.
There is no prerecorded-video upload workflow and no cloud-service dependency.

## Application architecture

- **Frontend:** React, TypeScript, Vite, Tailwind CSS, MediaDevices, Canvas, and
  the browser WebSocket API.
- **Backend:** FastAPI and Uvicorn; it authenticates each WebSocket, validates
  frame size and dimensions, throttles processing, and reports health.
- **Vision:** Ultralytics YOLO runs the model's COCO classes (including everyday
  devices and household objects); OpenCV
  Haar cascade face detection blurs faces before inference; Supervision
  ByteTrack maintains independent tracking IDs per camera session.
- **Storage:** Frames and events are held only in process memory and are not
  persisted. Browser event history and analytics reset when the camera stops.
- **Inference:** CPU by default. CUDA can be selected when a compatible PyTorch
  installation and GPU are available.

The default `yolo11n.pt` COCO weights can be downloaded by Ultralytics at first
startup; alternatively set `MODEL_PATH` to an existing compatible weights file.
The configured model is evaluated across its exposed COCO classes at 960 px
inference resolution. COCO does not reliably distinguish brands or fine-grained
devices such as an iPhone from a generic phone, and the application will not
claim unsupported brand/model identification. Review the license terms for
Ultralytics and the selected weights before distributing or using them commercially.

## Requirements

- Python 3.10+ (Python 3.11 recommended).
- Node.js 22.12+ and npm.
- A browser with `getUserMedia` support. Camera access generally requires
  `localhost` or HTTPS; mobile devices require HTTPS for remote access.
- Internet access on first startup only if the model weights are not already
  available locally.

## Setup

From the project root in Windows PowerShell:

```powershell
Copy-Item .env.example .env

Set-Location .\backend
py -3.11 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
Set-Location ..

Set-Location .\frontend
npm install
Set-Location ..
```

If PowerShell blocks virtual-environment activation, use the Python executable
directly instead:

```powershell
.\backend\.venv\Scripts\python.exe -m pip install -r .\backend\requirements.txt
```

Local development supplies the required variables through the process environment.
Kubernetes deployments source application settings from the `app` ConfigMap and frontend runtime settings
from the `frontend-runtime` ConfigMap; Dockerfiles contain no application environment
values or build arguments. Set matching `AUTH_TOKEN` values in those ConfigMaps.

## Run locally

Start the backend in one PowerShell terminal:

```powershell
Set-Location .\backend
.\.venv\Scripts\python.exe run.py
```

The first startup loads the YOLO model and can download `yolo11n.pt`. With the
default port, check readiness at `http://localhost:8000/health`;
`model_ready` must be `true` before
the camera stream can connect.

Start the frontend in another PowerShell terminal:

```powershell
Set-Location .\frontend
npm run dev -- --host 0.0.0.0
```

Open the Vite URL (usually `http://localhost:5173`), choose a camera, and select
**Start camera**. Allow browser camera permission. The browser sends actual live
JPEG frames to `/ws/live`; when inference is ready, boxes, tracking IDs,
analytics, and recent events are shown. Select **Stop** to end the stream and
release the camera.

To run tests:

```powershell
.\backend\.venv\Scripts\python.exe -m pytest -q
Set-Location .\frontend
npm test
npm run build
```

## Configuration

Configuration is read from environment variables (or the project-root `.env`):

| Variable | Default | Description |
| --- | --- | --- |
| `BACKEND_HOST` | `0.0.0.0` | Backend bind host. |
| `BACKEND_PORT` | `8000` | Backend port. |
| `MODEL_PATH` | `yolo11n.pt` | Local Ultralytics-compatible model path/name. |
| `CONFIDENCE_THRESHOLD` | `0.35` | Minimum detection confidence. |
| `FRAME_RATE` | `3` | Backend target processing rate in frames/second. |
| `MAX_FRAME_RATE` | `5` | Upper processing-rate cap. |
| `MAX_FRAME_SIZE` | `2000000` | Maximum incoming JPEG bytes. |
| `MAX_IMAGE_DIMENSION` | `4096` | Maximum width or height before decode. |
| `INFERENCE_DEVICE` | `cpu` | `cpu` or a supported CUDA device such as `0`. |
| `FACE_BLUR_ENABLED` | `true` | Blur detected faces before inference. |
| `AUTH_TOKEN` | `dev-token-change-me` | Shared WebSocket development token. |
| `ALLOWED_ORIGINS` | Local Vite and localhost port 80 origins | Comma-separated allowed browser origins. |
| `VITE_API_URL` | `http://backend:8000` (or loopback on localhost) | HTTP backend base URL used by the frontend. |
| `VITE_WS_URL` | `ws://backend:8000/ws/live` (or loopback on localhost) | WebSocket URL used by the frontend. |
| `VITE_AUTH_TOKEN` | `dev-token-change-me` | Token sent in the WebSocket auth message. |
| `VITE_FRAME_WIDTH` | `640` | Maximum width of transmitted frames. |
| `VITE_FRAME_RATE` | `3` | Browser capture cadence in frames/second. |
| `VITE_JPEG_QUALITY` | `0.72` | JPEG quality from 0.1 to 1.0. |

`AUTH_TOKEN` is a shared application token, not user identity management. A
browser-delivered token is visible to that browser user; use an appropriate
authenticated application/session mechanism for deployments with untrusted
users. Use HTTPS/WSS when the frontend is not on localhost.

## Remote backend

To use a separately hosted backend, set the frontend values before starting or
building Vite, for example in the project-root `.env`:

```dotenv
VITE_API_URL=https://vision-api.example.com
VITE_WS_URL=wss://vision-api.example.com/ws/live
VITE_AUTH_TOKEN=<same-token-configured-on-backend>
```

Runtime `window.__ENV__.API_URL` and `window.__ENV__.WS_URL` values from
`/env-config.js` take precedence over these build-time values. Configure the
backend's `ALLOWED_ORIGINS` with the exact frontend origin, make the WebSocket
route available through your network path, and use TLS for camera access
outside localhost. A remote backend bound to a private address is not reachable
from a phone unless the browser can route to that address.

## Docker

The frontend image builds the Vite application and serves its static files with
unprivileged NGINX on port `8080`. Build arguments configure Vite at image-build
time; runtime URL overrides can instead be supplied through `/env-config.js`.

From the project root in Windows PowerShell:

```powershell
docker build -t sentinel-vision-frontend `
  --build-arg VITE_API_URL=http://localhost:8000 `
  --build-arg VITE_WS_URL=ws://localhost:8000/ws/live `
  --build-arg VITE_AUTH_TOKEN=replace-this-token `
  .\frontend
docker run --rm -p 8080:8080 sentinel-vision-frontend
```

Open `http://localhost:8080`. For a remotely hosted backend, set `VITE_API_URL`
and `VITE_WS_URL` to URLs reachable from the user's browser, or override them
in `/env-config.js`. When neither is configured, the frontend uses the
`backend:8000` service address in production and `127.0.0.1:8000` on localhost;
it selects secure URL schemes when the page is served over HTTPS.

The auth token is embedded in the browser bundle and is not secret. Do not use
this shared-token arrangement as user authentication for an untrusted public
application.

Build and run the backend separately:

```powershell
docker build -t sentinel-vision-backend .\backend
docker run --rm -p 8000:8000 `
  -e BACKEND_HOST=0.0.0.0 `
  -e BACKEND_PORT=8000 `
  -e AUTH_TOKEN=replace-this-token `
  -e "ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173,http://localhost:80" `
  -e MODEL_PATH=yolo11n.pt `
  sentinel-vision-backend
```

The image installs CPU PyTorch. For offline or pre-provisioned weights, mount a
model directory and set `MODEL_PATH` to the mounted file. CUDA support requires
a compatible host runtime and PyTorch installation; GPU setup is intentionally
not part of this application container.

## Troubleshooting

- **No camera listed:** press refresh, allow camera permission, and check the
  browser's site permissions. The start button can request permission even
  before labels are available.
- **Camera permission or playback fails:** use `localhost` or HTTPS, and check
  that another application has not exclusively acquired the camera.
- **WebSocket authentication fails:** ensure `AUTH_TOKEN` and `VITE_AUTH_TOKEN`
  match, then restart the backend and Vite.
- **Model not ready:** inspect backend logs for the model load error; verify
  `MODEL_PATH`, model class names, model file availability, and first-run
  network access when using the default model.
- **Phone cannot connect:** use a trusted HTTPS frontend origin and set
  `VITE_API_URL` and `VITE_WS_URL` to backend addresses reachable by the phone.
  Add the exact frontend origin to `ALLOWED_ORIGINS`.
- **Slow CPU inference:** lower `VITE_FRAME_RATE` or `VITE_FRAME_WIDTH`, or use
  an appropriate CUDA-enabled PyTorch setup.
- **PowerShell activation is blocked:** use the direct `.venv\Scripts\python.exe`
  command shown in setup instead of changing machine-wide execution policy.

## AWS and Kubernetes infrastructure

The Terraform configuration is split into two independent roots:

| Directory | Responsibility |
| --- | --- |
| [`tf/`](./tf/) | Creates the AWS network and EKS cluster by using the shared AWS Terraform modules. |
| [`kube-tf/`](./kube-tf/) | Configures the existing EKS cluster with Kubernetes namespaces, Sentinel frontend/backend workloads, ingress-nginx, cert-manager, and Rancher. |

Apply the infrastructure in order: provision the VPC and EKS cluster from
`tf/` first, then apply `kube-tf/` to deploy cluster resources. Each directory
has its own Terraform configuration and S3 state key, so initialize, plan, and
apply Terraform separately from each directory. The Kubernetes configuration
expects the EKS cluster to exist and uses AWS CLI credentials to access it.

For cluster resources and setup details, see the
[Kubernetes Terraform README](./kube-tf/README.md). For the ingress controller,
load balancer, DNS lookup, and Rancher configuration, see the
[Rancher and ingress guide](./kube-tf/RANCHER_README.md).
