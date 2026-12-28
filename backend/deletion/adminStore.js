/**
 * The server's side of the store that src/utils/deletionSteps.js uses (B33). Firestore and Storage through the Admin SDK.
 * `bucket` may be null; then files are left alone and the report says so.
 */
function adminStore(db, bucket, { seconds = 45 } = {}) {
  const stopAt = Date.now() + seconds * 1000;
  const one = (d) => ({ id: d.id, path: d.ref.path.split("/"), data: d.data() });
  const files = async (prefix) => {
    if (!bucket) throw new Error("no Storage bucket set");
    const [list] = await bucket.getFiles({ prefix: `${prefix}/` });
    return list;
  };
  /** The first level below a record is counted; everything under it goes too. */
  const below = async (path) => {
    const kinds = await db.doc(path.join("/")).listCollections();
    const counts = await Promise.all(kinds.map(async (k) => (await k.count().get()).data().count));
    return { kinds, count: counts.reduce((a, b) => a + b, 0) };
  };
  /** Deepest first, a few hundred at a time. What is already anonymous is skipped, so a run that stops goes on where it was. */
  const rewrite = async (path, fn) => {
    let changed = 0;
    for (const kind of await db.doc(path).listCollections()) {
      const refs = await kind.listDocuments(); // also those that hold nothing themselves but have records below them
      for (let i = 0; i < refs.length; i += 300) {
        if (Date.now() > stopAt) throw new Error("too much for one go; the next try carries on from here");
        const docs = (await db.getAll(...refs.slice(i, i + 300))).filter((d) => !d.exists || d.data().anonymised !== true);
        for (let j = 0; j < docs.length; j += 50) for (const n of await Promise.all(docs.slice(j, j + 50).map((d) => rewrite(d.ref.path, fn)))) changed += n;
        const batch = db.batch();
        const own = docs.filter((d) => d.exists);
        own.forEach((d) => batch.set(d.ref, fn(d.data())));
        if (own.length) await batch.commit();
        changed += own.length;
      }
    }
    return changed;
  };
  return {
    get: async (path) => { const s = await db.doc(path.join("/")).get(); return { exists: s.exists, data: s.exists ? s.data() : null }; },
    set: (path, data) => db.doc(path.join("/")).set(data),
    update: (path, changes) => db.doc(path.join("/")).update(changes),
    remove: (path) => db.doc(path.join("/")).delete(),
    find: async (path, filters = []) => {
      let q = db.collection(path.join("/"));
      for (const [field, value, how = "=="] of filters) q = q.where(field, how, value);
      const { docs } = await q.get();
      return docs.map(one);
    },
    startingWith: async (name, text) => (await db.collection(name).orderBy("__name__").startAt(text).endAt(`${text}\uf8ff`).get()).docs.map(one),
    clearBelow: async (path) => {
      const { kinds, count } = await below(path);
      for (const kind of kinds) await db.recursiveDelete(kind);
      return count;
    },
    rewriteBelow: (path, fn) => rewrite(path.join("/"), fn),
    countBelow: async (path) => (await below(path)).count,
    clearFolder: async (prefix) => {
      const list = await files(prefix);
      for (let i = 0; i < list.length; i += 20) await Promise.all(list.slice(i, i + 20).map((f) => f.delete({ ignoreNotFound: true })));
      return list.length;
    },
    countFiles: async (prefix) => (await files(prefix)).length,
  };
}

module.exports = { adminStore };
