# Render Setup (Mini Asteroids Multiplayer)

## 1) Create the Render service
1. Go to https://dashboard.render.com
2. Click New + -> Web Service
3. Connect your repo/folder for this project
4. Use these settings:
   - Runtime: Node
   - Build Command: `npm install`
   - Start Command: `npm start`
   - Health Check Path: `/health`
   - Plan: Starter (or higher for better realtime stability)

If you use Render Blueprint, this repo already includes `render.yaml`.

## 2) Confirm backend is live
Open your Render URL health endpoint:

`https://<your-render-service>.onrender.com/health`

Expected response:

`{"ok":true,"rooms":0}`

## 3) Point Netlify client to the new Render websocket
Open your Netlify game URL once with query override:

`https://<your-netlify-site>.netlify.app/?ws=wss://<your-render-service>.onrender.com`

The client stores this URL in localStorage and reuses it.

## 4) Quick multiplayer test
1. Open Netlify URL on PC and Phone
2. Enter multiplayer lobby
3. Use Quick Match or Private Room
4. Confirm both players join and move

## Notes
- Netlify hosts frontend only.
- Render hosts realtime websocket server.
- If lobby says server unreachable, verify `/health` first.
