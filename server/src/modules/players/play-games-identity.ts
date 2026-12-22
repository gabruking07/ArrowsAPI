import { createHash, randomUUID } from 'node:crypto';
import type { DocumentReference, Firestore } from 'firebase-admin/firestore';

const gameId = 'arrows';

export type VerifiedPlayGamesPlayer = {
  applicationId: string;
  playerId: string;
  alternatePlayerId?: string;
};

export type LegacyIdentityLink = { uid: string; legacyPlayerId: string; gameId: typeof gameId; pendingPlayerCreation?: true };
type Namespace = Pick<Firestore, 'collection'> | Pick<DocumentReference, 'collection'>;

export class IdentityConflict extends Error {
  constructor() { super('This Play Games profile or game account already has another link.'); }
}

function playerKeys(identity: VerifiedPlayGamesPlayer) {
  const ids = new Set([identity.playerId, identity.alternatePlayerId].filter((id): id is string => Boolean(id)));
  return [...ids].map((id) => createHash('sha256').update(JSON.stringify([gameId, identity.applicationId, id])).digest('hex'));
}

function asLink(value: unknown): LegacyIdentityLink {
  const record = value as Partial<LegacyIdentityLink> | undefined;
  if (record?.gameId !== gameId || typeof record.uid !== 'string' || !/^[a-f0-9-]{36}$/.test(record.uid)
      || typeof record.legacyPlayerId !== 'string' || !/^[a-f0-9]{24}$/.test(record.legacyPlayerId)) throw new IdentityConflict();
  return { uid: record.uid, legacyPlayerId: record.legacyPlayerId, gameId, ...(record.pendingPlayerCreation === true ? { pendingPlayerCreation: true } : {}) };
}

function sameLink(left: LegacyIdentityLink, right: LegacyIdentityLink) {
  return left.uid === right.uid && left.legacyPlayerId === right.legacyPlayerId;
}

function newLegacyAccount(legacyPlayerId: string): LegacyIdentityLink {
  if (!/^[a-f0-9]{24}$/.test(legacyPlayerId)) throw new IdentityConflict();
  return { uid: randomUUID(), legacyPlayerId, gameId };
}

export async function reserveLegacyUid(database: Firestore, legacyPlayerId: string, namespace: Namespace = database) {
  const proposed = newLegacyAccount(legacyPlayerId);
  const ref = namespace.collection('identityLinks').doc('legacy-arrows-' + legacyPlayerId);
  return database.runTransaction(async (tx) => {
    const current = await tx.get(ref);
    if (current.exists) {
      const link = asLink(current.data());
      if (link.legacyPlayerId !== legacyPlayerId) throw new IdentityConflict();
      return link;
    }
    tx.create(ref, { ...proposed, pendingPlayGamesLink: true });
    tx.create(namespace.collection('users').doc(proposed.uid), { uid: proposed.uid, createdAt: new Date() });
    return proposed;
  });
}

export async function writeIdentityLink(database: Firestore, identity: VerifiedPlayGamesPlayer, legacyPlayerId: string, namespace: Namespace = database) {
  return linkProfile(database, identity, newLegacyAccount(legacyPlayerId), namespace);
}

export async function reservePlayGamesPlayer(database: Firestore, identity: VerifiedPlayGamesPlayer, newPlayerId: string, namespace: Namespace = database) {
  return linkProfile(database, identity, { ...newLegacyAccount(newPlayerId), pendingPlayerCreation: true }, namespace);
}

async function linkProfile(database: Firestore, identity: VerifiedPlayGamesPlayer, proposed: LegacyIdentityLink, namespace: Namespace) {
  const links = namespace.collection('identityLinks');
  const providerRefs = playerKeys(identity).map((key) => links.doc('play-games-' + key));

  return database.runTransaction(async (tx) => {
    const providers = await tx.getAll(...providerRefs);
    const linkedProviders = providers.filter((snapshot) => snapshot.exists).map((snapshot) => asLink(snapshot.data()));
    const legacyPlayerId = proposed.pendingPlayerCreation && linkedProviders[0] ? linkedProviders[0].legacyPlayerId : proposed.legacyPlayerId;
    const legacyRef = links.doc('legacy-arrows-' + legacyPlayerId);
    const legacy = await tx.get(legacyRef);
    const link = legacy.exists ? asLink(legacy.data()) : proposed;
    const pending = legacy.get('pendingPlayGamesLink') === true;
    if (link.legacyPlayerId !== legacyPlayerId
        || (legacy.exists && !pending && !linkedProviders.length)
        || ((!legacy.exists || pending) && linkedProviders.length)
        || linkedProviders.some((provider) => !sameLink(provider, link))) throw new IdentityConflict();

    if (!legacy.exists) {
      tx.create(legacyRef, { ...link, pendingPlayGamesLink: false });
      tx.create(namespace.collection('users').doc(link.uid), { uid: link.uid, createdAt: new Date() });
    }
    if (pending) tx.update(legacyRef, { pendingPlayGamesLink: false });
    for (const [index, provider] of providers.entries()) {
      if (!provider.exists) tx.create(providerRefs[index]!, { uid: link.uid, legacyPlayerId: link.legacyPlayerId, gameId });
    }
    return link;
  });
}

export async function readIdentityLink(database: Firestore, identity: VerifiedPlayGamesPlayer, namespace: Namespace = database) {
  const links = namespace.collection('identityLinks');
  const refs = playerKeys(identity).map((key) => links.doc('play-games-' + key));
  return database.runTransaction(async (tx) => {
    const snapshots = await tx.getAll(...refs);
    const providers = snapshots.filter((snapshot) => snapshot.exists).map((snapshot) => asLink(snapshot.data()));
    const match = providers[0];
    if (!match) return null;
    if (providers.some((provider) => !sameLink(provider, match))) throw new IdentityConflict();
    const legacy = await tx.get(links.doc('legacy-arrows-' + match.legacyPlayerId));
    if (!legacy.exists || legacy.get('pendingPlayGamesLink') === true || !sameLink(asLink(legacy.data()), match)) throw new IdentityConflict();
    for (const snapshot of snapshots) {
      if (!snapshot.exists) tx.create(snapshot.ref, match);
    }
    return asLink(legacy.data());
  });
}

export async function finishPlayGamesPlayer(database: Firestore, link: LegacyIdentityLink, namespace: Namespace = database) {
  const ref = namespace.collection('identityLinks').doc('legacy-arrows-' + link.legacyPlayerId);
  await database.runTransaction(async (tx) => {
    const current = asLink((await tx.get(ref)).data());
    if (!sameLink(current, link)) throw new IdentityConflict();
    if (current.pendingPlayerCreation) tx.update(ref, { pendingPlayerCreation: false });
  });
}

export async function deletePlayGamesIdentity(database: Firestore, legacyPlayerId: string, namespace: Namespace = database) {
  const links = namespace.collection('identityLinks');
  const legacyRef = links.doc('legacy-arrows-' + legacyPlayerId);
  return database.runTransaction(async (tx) => {
    const legacy = await tx.get(legacyRef);
    if (!legacy.exists) return;
    const link = asLink(legacy.data());
    const related = await tx.get(links.where('legacyPlayerId', '==', legacyPlayerId));
    if (link.legacyPlayerId !== legacyPlayerId || related.docs.some((doc) => !sameLink(asLink(doc.data()), link))) throw new IdentityConflict();
    for (const doc of related.docs) tx.delete(doc.ref);
    tx.delete(namespace.collection('users').doc(link.uid));
  });
}
