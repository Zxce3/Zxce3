// One Worker for every live image in the profile README.
//   /          a random quote, new on every view
//   /room.svg  the desk in Jogja, redrawn at most every 30 minutes
import quotes from "./quotes.js";
import { renderRoom } from "../room/render.mjs";
import { getWeather, getLog } from "../room/data.mjs";

async function room(env) {
  const [weather, log] = await Promise.all([getWeather(), getLog("Zxce3", env.GITHUB_TOKEN)]);
  // A room missing its data is only kept briefly, so an API hiccup doesn't stick around.
  const age = weather && log.length ? 1800 : 120;
  return new Response(renderRoom({ weather, log }), {
    headers: { "content-type": "image/svg+xml; charset=utf-8", "cache-control": `public, max-age=${age}` },
  });
}

export default {
  fetch(request, env) {
    return new URL(request.url).pathname === "/room.svg" ? room(env) : quotes.fetch();
  },
};
