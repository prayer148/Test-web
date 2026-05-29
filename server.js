const http = require("http");
const https = require("https");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFile } = require("child_process");

const PORT = Number(process.env.PORT || 4173);
const PUBLIC_DIR = path.join(__dirname, "public");
const WALLPAPER_DIR = path.join(os.homedir(), "Pictures", "MoodWallpapers");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml"
};

const moodPools = {
  calm: {
    label: "Calm",
    music: "classic pilgrim yoga, breath bowls, soft tanpura",
    images: [
      "https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=3840&q=90",
      "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=3840&q=90",
      "https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=3840&q=90"
    ],
    hue: 184
  },
  focus: {
    label: "Focus",
    music: "true piano, glass keys, quiet momentum",
    images: [
      "https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=3840&q=90",
      "https://images.unsplash.com/photo-1497366811353-6870744d04b2?auto=format&fit=crop&w=3840&q=90",
      "https://images.unsplash.com/photo-1518005020951-eccb494ad742?auto=format&fit=crop&w=3840&q=90"
    ],
    hue: 214
  },
  dream: {
    label: "Dream",
    music: "temple vibe, distant bell, midnight drift",
    images: [
      "https://images.unsplash.com/photo-1470770841072-f978cf4d019e?auto=format&fit=crop&w=3840&q=90",
      "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=3840&q=90",
      "https://images.unsplash.com/photo-1419242902214-272b3f66ee7a?auto=format&fit=crop&w=3840&q=90"
    ],
    hue: 264
  },
  energy: {
    label: "Energy",
    music: "Japanese spring spa, water, bamboo, morning lift",
    images: [
      "https://images.unsplash.com/photo-1500534314209-a25ddb2bd429?auto=format&fit=crop&w=3840&q=90",
      "https://images.unsplash.com/photo-1493246507139-91e8fad9978e?auto=format&fit=crop&w=3840&q=90",
      "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=3840&q=90"
    ],
    hue: 28
  },
  human: {
    label: "Human",
    music: "natural rain, warm room tone, gentle strings",
    images: [
      "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=3840&q=90",
      "https://images.unsplash.com/photo-1529626455594-4ff0802cfb7e?auto=format&fit=crop&w=3840&q=90",
      "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=3840&q=90"
    ],
    hue: 348
  }
};

function sendJson(res, statusCode, data) {
  const body = JSON.stringify(data);
  res.writeHead(statusCode, {
    "content-type": "application/json; charset=utf-8",
    "content-length": Buffer.byteLength(body)
  });
  res.end(body);
}

function serveStatic(req, res) {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const requestedPath = url.pathname === "/" ? "/index.html" : url.pathname;
  const safePath = path.normalize(decodeURIComponent(requestedPath)).replace(/^(\.\.[/\\])+/, "");
  const filePath = path.join(PUBLIC_DIR, safePath);

  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  fs.readFile(filePath, (error, data) => {
    if (error) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }

    const extension = path.extname(filePath).toLowerCase();
    res.writeHead(200, { "content-type": MIME_TYPES[extension] || "application/octet-stream" });
    res.end(data);
  });
}

function download(url, destination) {
  return new Promise((resolve, reject) => {
    const request = https.get(url, { headers: { "user-agent": "MoodWallpaper/1.0" } }, (response) => {
      if ([301, 302, 303, 307, 308].includes(response.statusCode)) {
        response.resume();
        download(response.headers.location, destination).then(resolve, reject);
        return;
      }

      if (response.statusCode !== 200) {
        response.resume();
        reject(new Error(`Image source returned ${response.statusCode}`));
        return;
      }

      fs.mkdirSync(path.dirname(destination), { recursive: true });
      const file = fs.createWriteStream(destination);
      response.pipe(file);
      file.on("finish", () => file.close(resolve));
      file.on("error", reject);
    });

    request.on("error", reject);
    request.setTimeout(30000, () => {
      request.destroy(new Error("Image download timed out"));
    });
  });
}

function setWindowsWallpaper(imagePath) {
  const script = `
Add-Type @"
using System.Runtime.InteropServices;
public class Wallpaper {
  [DllImport("user32.dll", SetLastError = true)]
  public static extern bool SystemParametersInfo(int uAction, int uParam, string lpvParam, int fuWinIni);
}
"@
[Wallpaper]::SystemParametersInfo(20, 0, "${imagePath.replace(/\\/g, "\\\\")}", 3) | Out-Null
`;

  return new Promise((resolve, reject) => {
    execFile("powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", script], (error) => {
      if (error) {
        reject(error);
        return;
      }

      resolve();
    });
  });
}

function wallpaperUrlFor(moodKey) {
  const mood = moodPools[moodKey] || moodPools.calm;
  return mood.images[Math.floor(Math.random() * mood.images.length)];
}

async function applyWallpaper(req, res) {
  if (process.platform !== "win32") {
    sendJson(res, 400, { ok: false, error: "PC wallpaper setting is currently supported on Windows only." });
    return;
  }

  let body = "";
  req.on("data", (chunk) => {
    body += chunk;
    if (body.length > 2048) {
      req.destroy();
    }
  });

  req.on("end", async () => {
    try {
      const payload = body ? JSON.parse(body) : {};
      const moodKey = moodPools[payload.mood] ? payload.mood : "calm";
      const imageUrl = typeof payload.imageUrl === "string" && payload.imageUrl.startsWith("https://")
        ? payload.imageUrl
        : wallpaperUrlFor(moodKey);
      const fileName = `${moodKey}-${new Date().toISOString().replace(/[:.]/g, "-")}.jpg`;
      const imagePath = path.join(WALLPAPER_DIR, fileName);

      await download(imageUrl, imagePath);
      await setWindowsWallpaper(imagePath);

      sendJson(res, 200, { ok: true, imagePath, mood: moodKey });
    } catch (error) {
      sendJson(res, 500, { ok: false, error: error.message });
    }
  });
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);

  if (req.method === "GET" && url.pathname === "/api/moods") {
    sendJson(res, 200, { moods: moodPools });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/wallpaper") {
    applyWallpaper(req, res);
    return;
  }

  if (req.method === "GET") {
    serveStatic(req, res);
    return;
  }

  res.writeHead(405);
  res.end("Method not allowed");
});

server.listen(PORT, () => {
  console.log(`Mood Wallpaper is running at http://localhost:${PORT}`);
});
