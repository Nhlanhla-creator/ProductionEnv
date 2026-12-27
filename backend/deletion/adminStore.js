/**
 * The server's side of the store that src/utils/deletionSteps.js uses (B33). Firestore and Storage through the Admin SDK.
 * `bucket` may be null; then files are left alone and the report says so.
 */
function adminStore(db, bucket) {
  const one = (d) => ({ id: d.id, path: d.ref.path.split("/"), data: d.data() });
  const files = async (prefix) => {
    if (!bucket) throw new Error("no Storage bucket set");
    const [list] = await bucket.getFiles({ prefix: `${prefix}/` });
    return list;
  };
  return {
    get: async (path) => { const s = await db.doc(path.join("/")).get(); return { exists: s.exists, data: s.exists ? s.data() : null }; },
    set: (path, data) => db.doc(path.join("/")).set(data),
    update: (path, changes) => db.doc(path.join("/")).update(changes),
    remove: (path) => db.doc(path.join("/")).delete(),
    find: async (path, filters = []) => {
      let q = db.collection(path.join("/"));
      for (const [field, value] of filters) q = q.where(field, "==", value);
      const { docs } = await q.get();
      return docs.map(one);
    },
    clearFolder: async (prefix) => {
      const list = await files(prefix);
      for (const f of list) await f.delete({ ignoreNotFound: true });
      return list.length;
    },
    countFiles: async (prefix) => (await files(prefix)).length,
  };
}

module.exports = { adminStore };
