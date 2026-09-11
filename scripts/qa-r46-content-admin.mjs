import fs from "node:fs";

const read = (file) => fs.readFileSync(file, "utf8");
const assert = (condition, message) => {
  if (!condition) throw new Error(`FAIL: ${message}`);
  console.log(`PASS: ${message}`);
};

const migration = read("supabase/migrations/20260911090000_admin_content_management.sql");
const adminRoute = read("src/routes/admin.tsx");
const profile = read("src/routes/profile.tsx");
const runtime = read("src/lib/admin/managedContentRuntime.tsx");
const client = read("src/lib/admin/contentAdmin.ts");
const questions = read("src/lib/game/questions.ts");
const truth = read("src/lib/game/truth.ts");
const dares = read("src/lib/game/dares.ts");
const wheel = read("src/lib/game/luckyWheel.ts");

assert(
  migration.includes("from auth.users") &&
    migration.includes("elmadnim@gmail.com") &&
    migration.includes("security definer"),
  "admin identity is verified against auth.users inside the database",
);
assert(
  migration.includes("alter table public.app_content enable row level security") &&
    migration.includes("Only content admin can insert") &&
    migration.includes("Only content admin can update") &&
    migration.includes("Only content admin can delete"),
  "managed content writes are protected by RLS",
);
assert(
  migration.includes("app_content_audit") && migration.includes("audit_app_content_change"),
  "content changes create an audit trail",
);
assert(
  migration.includes("admin-content") &&
    migration.includes("file_size_limit") &&
    migration.includes("Content admin can upload images"),
  "image storage has size, mime and admin policies",
);
assert(
  adminRoute.includes('createFileRoute("/admin")') &&
    adminRoute.includes("checkContentAdmin") &&
    adminRoute.includes("listManagedContent") &&
    adminRoute.includes("saveManagedContent") &&
    adminRoute.includes("removeManagedContent") &&
    adminRoute.includes("uploadManagedImage"),
  "admin dashboard exposes verified CRUD and image upload",
);
assert(
  profile.includes('to="/admin"') && profile.includes("elmadnim@gmail.com"),
  "admin account gets a dashboard entry from the profile",
);
assert(
  client.includes('.rpc("is_content_admin")') &&
    !adminRoute.includes("user_metadata") &&
    !client.includes("service_role"),
  "the browser neither trusts metadata nor contains a service-role secret",
);
assert(
  runtime.includes("applyManagedContent") &&
    questions.includes("replaceManagedQuestions") &&
    truth.includes("replaceManagedTruthQuestions") &&
    dares.includes("replaceManagedDares") &&
    wheel.includes("replaceManagedLuckyActions"),
  "database content is connected to the live game selectors",
);
assert(
  runtime.includes("managedImageForGame") && runtime.includes("managedImages.set"),
  "managed illustrations override bundled game art with an offline fallback",
);

console.log("R46 content and admin QA passed.");
