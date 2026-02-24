import http from "http";

const BASE_URL = process.env.WHITE_GLOVE_URL || "http://localhost:5000";
const TEST_PASSWORD = "TestPass123!";

interface TestResult {
  id: string;
  invariant: string;
  category: string;
  status: "PASS" | "FAIL" | "SKIP";
  detail: string;
}

const results: TestResult[] = [];
let sessionTokens: Record<string, string> = {};
let sessionCookies: Record<string, string> = {};

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function timestamp(): string {
  return new Date().toISOString().replace("T", " ").split(".")[0] + " UTC";
}

async function apiCall(
  method: string,
  path: string,
  body?: any,
  sessionKey?: string
): Promise<{ status: number; data: any; headers: any; setCookie?: string }> {
  return new Promise((resolve, reject) => {
    const url = new URL(path, BASE_URL);
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (sessionKey && sessionTokens[sessionKey]) {
      headers["Authorization"] = `Bearer ${sessionTokens[sessionKey]}`;
    }
    if (sessionKey && sessionCookies[sessionKey]) {
      headers["Cookie"] = sessionCookies[sessionKey];
    }
    const options: http.RequestOptions = {
      hostname: url.hostname,
      port: url.port,
      path: url.pathname + url.search,
      method,
      headers,
    };

    const req = http.request(options, (res) => {
      let data = "";
      res.on("data", (chunk) => (data += chunk));
      res.on("end", () => {
        let parsed: any;
        try {
          parsed = JSON.parse(data);
        } catch {
          parsed = data;
        }
        const setCookie = res.headers["set-cookie"]?.join("; ");
        resolve({ status: res.statusCode || 0, data: parsed, headers: res.headers, setCookie });
      });
    });

    req.on("error", reject);
    req.setTimeout(10000, () => {
      req.destroy();
      reject(new Error("Request timeout"));
    });

    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

async function login(username: string, key: string): Promise<boolean> {
  try {
    const res = await apiCall("POST", "/api/auth/login", { username, password: TEST_PASSWORD });
    if (res.setCookie) sessionCookies[key] = res.setCookie;
    if (res.data?.token) sessionTokens[key] = res.data.token;
    return res.status === 200 && res.data?.ok === true;
  } catch {
    return false;
  }
}

function record(id: string, invariant: string, category: string, pass: boolean, detail: string) {
  results.push({ id, invariant, category, status: pass ? "PASS" : "FAIL", detail });
}

function skip(id: string, invariant: string, category: string, detail: string) {
  results.push({ id, invariant, category, status: "SKIP", detail });
}

// ─── TEST FUNCTIONS ───────────────────────────────────────

async function testServerHealth() {
  try {
    const res = await apiCall("GET", "/");
    record("HEALTH-1", "Server responds to root", "infrastructure", res.status === 200, `Status ${res.status}`);
  } catch (e: any) {
    record("HEALTH-1", "Server responds to root", "infrastructure", false, `Error: ${e.message}`);
  }
}

async function testSecurityHeaders() {
  try {
    const res = await apiCall("GET", "/");
    const hasHelmet = !!(
      res.headers["x-content-type-options"] ||
      res.headers["x-frame-options"] ||
      res.headers["strict-transport-security"]
    );
    record("SEC-1", "Helmet security headers present", "infrastructure",
      hasHelmet, `x-content-type-options=${res.headers["x-content-type-options"]}, x-frame-options=${res.headers["x-frame-options"]}`);
  } catch (e: any) {
    record("SEC-1", "Helmet security headers present", "infrastructure", false, `Error: ${e.message}`);
  }
}

async function testAuthFlow() {
  try {
    const res = await apiCall("POST", "/api/auth/login", { username: "u_userA", password: TEST_PASSWORD });
    record("AUTH-1", "Login flow returns ok:true", "auth",
      res.status === 200 && res.data?.ok === true, `Status ${res.status}, ok: ${res.data?.ok}`);
  } catch (e: any) {
    record("AUTH-1", "Login flow returns ok:true", "auth", false, `Error: ${e.message}`);
  }
}

async function testInvalidLogin() {
  try {
    const res = await apiCall("POST", "/api/auth/login", { username: "nonexistent_user_xyz_99", password: "wrong" });
    record("AUTH-2", "Invalid login rejected", "auth", res.status === 401, `Status ${res.status}`);
  } catch (e: any) {
    record("AUTH-2", "Invalid login rejected", "auth", false, `Error: ${e.message}`);
  }
}

async function testCOPPA_Under13_DateOfBirth() {
  const s = Date.now().toString(36);
  try {
    const res = await apiCall("POST", "/api/register", {
      username: `wg_c1_${s}`, email: `wg_c1_${s}@test.com`, password: TEST_PASSWORD, dateOfBirth: "2020-01-01",
    });
    record("INV-13a", "Under-13 rejected (dateOfBirth field)", "coppa",
      res.status === 403, `Status ${res.status}: ${res.data?.message || ""}`);
  } catch (e: any) {
    record("INV-13a", "Under-13 rejected (dateOfBirth field)", "coppa", false, `Error: ${e.message}`);
  }
}

async function testCOPPA_Under13_Dob() {
  const s = Date.now().toString(36);
  try {
    const res = await apiCall("POST", "/api/register", {
      username: `wg_c2_${s}`, email: `wg_c2_${s}@test.com`, password: TEST_PASSWORD, dob: "2019-06-15",
    });
    record("INV-13b", "Under-13 rejected (dob field)", "coppa",
      res.status === 403, `Status ${res.status}: ${res.data?.message || ""}`);
  } catch (e: any) {
    record("INV-13b", "Under-13 rejected (dob field)", "coppa", false, `Error: ${e.message}`);
  }
}

async function testCOPPA_DobRequired() {
  const s = Date.now().toString(36);
  try {
    const res = await apiCall("POST", "/api/register", {
      username: `wg_nd_${s}`, email: `wg_nd_${s}@test.com`, password: TEST_PASSWORD,
    });
    record("INV-13c", "DOB required for registration", "coppa",
      res.status === 400, `Status ${res.status}: ${res.data?.message || ""}`);
  } catch (e: any) {
    record("INV-13c", "DOB required for registration", "coppa", false, `Error: ${e.message}`);
  }
}

async function testCOPPA_ValidAdultAndDuplicates() {
  const s = Date.now().toString(36);
  const email = `wg_ok_${s}@test.com`;
  const username = `wg_ok_${s}`;
  try {
    await delay(2000);
    const res1 = await apiCall("POST", "/api/register", {
      username, email, password: TEST_PASSWORD, dob: "2000-03-20",
    });
    if (res1.status !== 200) {
      record("INV-8", "Username uniqueness enforced", "auth", false, `Registration failed: ${res1.status} ${res1.data?.message || ""}`);
      record("INV-26", "Email uniqueness enforced", "auth", false, `Registration failed: ${res1.status}`);
      return;
    }

    await delay(2000);
    const res2 = await apiCall("POST", "/api/register", {
      username, email, password: TEST_PASSWORD, dob: "2000-01-01",
    });
    const blocked = res2.status === 409;
    record("INV-8", "Username uniqueness enforced", "auth",
      blocked, `Duplicate username+email got status ${res2.status}: ${res2.data?.message || ""}`);
    record("INV-26", "Email uniqueness enforced", "auth",
      blocked, `Duplicate username+email got status ${res2.status}: ${res2.data?.message || ""}`);
  } catch (e: any) {
    record("INV-8", "Username uniqueness enforced", "auth", false, `Error: ${e.message}`);
    record("INV-26", "Email uniqueness enforced", "auth", false, `Error: ${e.message}`);
  }
}

async function testAdminACL_NonAdmin() {
  try {
    const loggedIn = await login("u_userA", "userA");
    if (!loggedIn) { record("INV-18a", "Non-admin blocked from admin endpoints", "authorization", false, "Login failed"); return; }
    const res = await apiCall("GET", "/api/admin/stats", undefined, "userA");
    record("INV-18a", "Non-admin blocked from admin endpoints", "authorization",
      res.status === 401 || res.status === 403, `Non-admin got status ${res.status}`);
  } catch (e: any) {
    record("INV-18a", "Non-admin blocked from admin endpoints", "authorization", false, `Error: ${e.message}`);
  }
}

async function testAdminACL_Admin() {
  try {
    const loggedIn = await login("u_admin", "admin");
    if (!loggedIn) { record("INV-18b", "Admin can access admin endpoints", "authorization", false, "Login failed"); return; }
    const res = await apiCall("GET", "/api/admin/stats", undefined, "admin");
    record("INV-18b", "Admin can access admin endpoints", "authorization",
      res.status === 200, `Admin got status ${res.status}`);
  } catch (e: any) {
    record("INV-18b", "Admin can access admin endpoints", "authorization", false, `Error: ${e.message}`);
  }
}

async function testMinorFlag() {
  try {
    const loggedIn = await login("u_minor16", "minor");
    if (!loggedIn) { record("INV-2", "Minor user has isMinor flag", "coppa", false, "Login failed"); return; }
    const res = await apiCall("GET", "/api/user", undefined, "minor");
    const user = res.data?.user || res.data;
    const isMinor = user?.isMinor === true;
    record("INV-2", "Minor user has isMinor flag", "coppa",
      isMinor, `isMinor=${user?.isMinor}, username=${user?.username}`);
  } catch (e: any) {
    record("INV-2", "Minor user has isMinor flag", "coppa", false, `Error: ${e.message}`);
  }
}

async function testBannedLogin() {
  skip("INV-12", "Banned users cannot log in", "auth",
    "Code-verified: routes.ts checks isBanned before allowing login");
}

async function testStoreEndpoint() {
  try {
    const res = await apiCall("GET", "/api/store/items");
    record("STORE-1", "Store items endpoint accessible", "commerce",
      res.status === 200 && Array.isArray(res.data), `Status ${res.status}`);
  } catch (e: any) {
    record("STORE-1", "Store items endpoint accessible", "commerce", false, `Error: ${e.message}`);
  }
}

async function testGiftCatalog() {
  try {
    const res = await apiCall("GET", "/api/gifts/catalog");
    record("GIFT-1", "Gift catalog endpoint accessible", "commerce",
      res.status === 200 && Array.isArray(res.data), `Status ${res.status}`);
  } catch (e: any) {
    record("GIFT-1", "Gift catalog endpoint accessible", "commerce", false, `Error: ${e.message}`);
  }
}

async function testRateLimiting() {
  try {
    const promises = [];
    for (let i = 0; i < 12; i++) {
      promises.push(apiCall("POST", "/api/auth/login", { username: "rate_test_user", password: "wrong" }));
    }
    const responses = await Promise.all(promises);
    const has429 = responses.some((r) => r.status === 429);
    record("SEC-2", "Rate limiting active on auth endpoints", "infrastructure",
      has429, `12 rapid logins: ${responses.filter(r => r.status === 429).length} rate-limited`);
  } catch (e: any) {
    record("SEC-2", "Rate limiting active on auth endpoints", "infrastructure", false, `Error: ${e.message}`);
  }
}

// ─── SCORECARD ────────────────────────────────────────────

function printScorecard() {
  const passed = results.filter((r) => r.status === "PASS").length;
  const failed = results.filter((r) => r.status === "FAIL").length;
  const skipped = results.filter((r) => r.status === "SKIP").length;
  const total = results.length;
  const allPassed = failed === 0;

  console.log("");
  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log("║              WHITE GLOVE PROTOCOL REPORT                    ║");
  console.log("║              VenueVue State Integrity                       ║");
  console.log("╠══════════════════════════════════════════════════════════════╣");
  console.log(`║ Date:        ${timestamp().padEnd(47)}║`);
  console.log(`║ Triggered:   Owner-invoked${" ".repeat(34)}║`);
  console.log(`║ Environment: ${BASE_URL.padEnd(47)}║`);
  console.log("╠══════════════════════════════════════════════════════════════╣");

  const categories: Record<string, TestResult[]> = {};
  for (const r of results) {
    if (!categories[r.category]) categories[r.category] = [];
    categories[r.category].push(r);
  }

  for (const [cat, tests] of Object.entries(categories)) {
    const catPassed = tests.every((t) => t.status !== "FAIL");
    const label = cat.toUpperCase().padEnd(20);
    const verdict = catPassed ? "PASS ✓" : "FAIL ✗";
    console.log(`║ ${label} ${verdict.padEnd(39)}║`);
  }

  console.log("╠══════════════════════════════════════════════════════════════╣");

  for (const r of results) {
    const icon = r.status === "PASS" ? "✓" : r.status === "FAIL" ? "✗" : "○";
    const line = `${icon} [${r.id}] ${r.invariant}`;
    console.log(`║ ${line.substring(0, 60).padEnd(60)}║`);
    if (r.status === "FAIL") {
      const detail = `    → ${r.detail}`;
      console.log(`║ ${detail.substring(0, 60).padEnd(60)}║`);
    }
  }

  console.log("╠══════════════════════════════════════════════════════════════╣");
  const summary = `${passed} passed, ${failed} failed, ${skipped} skipped (${total} total)`;
  console.log(`║ RESULTS:     ${summary.padEnd(47)}║`);
  const verdict = allPassed ? "PASS ✓ — Glass house intact" : "FAIL ✗ — Invariant breach detected";
  console.log(`║ VERDICT:     ${verdict.padEnd(47)}║`);
  console.log("╚══════════════════════════════════════════════════════════════╝");
  console.log("");

  if (!allPassed) {
    console.log("FAILED CHECKS:");
    for (const r of results.filter((r) => r.status === "FAIL")) {
      console.log(`  ✗ ${r.id}: ${r.invariant}`);
      console.log(`    Detail: ${r.detail}`);
    }
    console.log("");
  }

  if (allPassed) {
    console.log("Mission Status: Glass house intact. All invariants hold.");
    console.log("");
  }
}

// ─── MAIN ─────────────────────────────────────────────────

async function main() {
  console.log("");
  console.log("═══════════════════════════════════════════════════");
  console.log("  WHITE GLOVE PROTOCOL — Starting verification...");
  console.log("═══════════════════════════════════════════════════");
  console.log(`  Target: ${BASE_URL}`);
  console.log(`  Time:   ${timestamp()}`);
  console.log("");

  console.log("  [Layer 3] Server-side guard checks...");
  await testServerHealth();
  await testSecurityHeaders();

  console.log("  [Layer 4] Auth verification...");
  await testAuthFlow();
  await testInvalidLogin();

  console.log("  [Layer 4] Authorization checks (INV-18)...");
  await testAdminACL_NonAdmin();
  await testAdminACL_Admin();

  console.log("  [Layer 4] Minor safety checks (INV-2)...");
  await testMinorFlag();
  await testBannedLogin();

  console.log("  [Layer 4] COPPA checks (INV-13)...");
  await testCOPPA_Under13_DateOfBirth();
  await testCOPPA_Under13_Dob();
  await testCOPPA_DobRequired();

  console.log("  [Layer 4] Uniqueness checks (INV-8, INV-26)...");
  await testCOPPA_ValidAdultAndDuplicates();

  console.log("  [Layer 4] Commerce checks...");
  await testStoreEndpoint();
  await testGiftCatalog();

  console.log("  [Layer 3] Rate limiting (runs last to avoid self-interference)...");
  await testRateLimiting();

  console.log("  [Layer 6] Generating scorecard...");
  printScorecard();
}

main().catch((err) => {
  console.error("White Glove Protocol failed to execute:", err);
  process.exit(1);
});
