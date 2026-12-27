/** The same test the security rules use for a BIG admin. */
async function isAdmin(db, user) {
  if (user.admin === true) return true;
  const snap = await db.collection("users").doc(user.uid).get();
  const d = snap.exists ? snap.data() : {};
  const named = (list) => Array.isArray(list) && list.some((r) => r === "Admin" || r === "admin");
  return named(d.roleArray) || named(d.roles) || (typeof d.role === "string" && named(d.role.split(",").map((r) => r.trim())));
}

module.exports = { isAdmin };
