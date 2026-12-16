import { emitKeypressEvents } from "node:readline";
import { hash } from "bcryptjs";

const input = process.stdin;
if (!input.isTTY) throw new Error("Use an interactive terminal.");
emitKeypressEvents(input);
input.setRawMode(true);
process.stderr.write("New admin password (hidden, 14 or more characters): ");
let password = "";
try {
  await new Promise(resolve => {
    function onKey(value, key) {
      if (key.ctrl && key.name === "c") process.exitCode = 1;
      if (process.exitCode || key.name === "return" || key.name === "enter") {
        input.off("keypress", onKey);
        resolve();
      } else if (key.name === "backspace") password = Array.from(password).slice(0, -1).join("");
      else if (value && !key.ctrl && !key.meta && !/[\x00-\x1f]/.test(value)) password += value;
    }
    input.on("keypress", onKey);
  });
} finally {
  input.setRawMode(false);
  input.pause();
  process.stderr.write("\n");
}
if (!process.exitCode) {
  if (password.length < 14 || Buffer.byteLength(password) > 72) throw new Error("Use at least 14 characters and at most 72 UTF-8 bytes.");
  const output = await hash(password, 12);
  process.stderr.write("Paste only the next line into ADMIN_PASSWORD_HASH in Vercel Production. Keep it private.\n");
  console.log(output);
  process.stderr.write("Use ADMIN_EMAIL (singular) and the password you just typed to sign in after redeploying.\n");
}
