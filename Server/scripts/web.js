// Basic impit example: download a page and read its title.
//   node scripts/impitBasic.js
//   node scripts/impitBasic.js "https://any-page.com"
const { Impit } = require("impit");
const cheerio = require("cheerio");

const url = process.argv[2] || "https://example.com";

async function main() {
  const impit = new Impit({ timeout: 10_000 }); // give up after 10 seconds

  const res = await impit.fetch(url); // 1) download the page
  console.log("Status:", res.status);
  if (!res.ok) return console.log("The site did not give us the page.");

  const html = await res.text(); // 2) get the HTML
  const $ = cheerio.load(html); // 3) read it with cheerio
  console.log("Title:", $("title").text().trim());
  console.log("Text:", $("p").first().text().trim());
}

main().catch((err) => console.error("Request failed:", err.message));
