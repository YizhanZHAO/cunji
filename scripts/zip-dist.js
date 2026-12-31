const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const dist = path.join(__dirname, "..", "dist");
const dirs = fs.readdirSync(dist).filter(d => fs.statSync(path.join(dist, d)).isDirectory());
if (!dirs.length) { console.error("dist/ 下没有打包产物，先运行 npm run pack:win"); process.exit(1); }
for (const d of dirs) {
  const zip = path.join(dist, d + ".zip");
  execSync(`cd "${dist}" && zip -r -q "${d}.zip" "${d}"`);
  console.log("已生成", zip);
}
