import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { Fixture } from '../../shared/types';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutUser(): Promise<void> {
  await firebaseSignOut(auth);
}

// ---------- Saved Predictions (Matches firebase-blueprint.json strictly) ----------

export interface SavedPredictionDoc {
  id: string;
  userId: string;
  fixtureId: number;
  matchweek: number;
  season: string;
  homeTeamName: string;
  awayTeamName: string;
  homeShortName: string;
  awayShortName: string;
  kickoffTime: string;
  predictedOutcome: 'H' | 'D' | 'A';
  predictedScore: string;
  homeWin: number;
  draw: number;
  awayWin: number;
  homeXg: number;
  awayXg: number;
  modelVersion: string;
  createdAt?: Timestamp;
}

const VALID_ID_REGEX = /^[a-zA-Z0-9_\-]+$/;

export function isValidFirestoreId(id: string): boolean {
  return id.length > 0 && id.length <= 128 && VALID_ID_REGEX.test(id);
}

function clampProb(n: number): number {
  return Math.max(0, Math.min(1, Math.round(n * 10000) / 10000));
}

export async function listSavedPredictions(uid: string): Promise<SavedPredictionDoc[]> {
  if (!uid) return [];
  const path = 'savedPredictions';
  try {
    const q = query(
      collection(db, path),
      where('userId', '==', uid),
      orderBy('kickoffTime', 'desc'),
      limit(60),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<SavedPredictionDoc, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function savePredictionSnapshot(
  uid: string,
  fixture: Fixture,
): Promise<SavedPredictionDoc> {
  const docId = `${uid.slice(0, 28)}_f${fixture.id}`;
  if (!isValidFirestoreId(docId)) {
    throw new Error('Invalid prediction snapshot identifier.');
  }
  const path = `savedPredictions/${docId}`;
  const payload = {
    userId: uid,
    fixtureId: fixture.id,
    matchweek: fixture.matchweek,
    season: fixture.season.slice(0, 16),
    homeTeamName: fixture.homeTeamName.slice(0, 64),
    awayTeamName: fixture.awayTeamName.slice(0, 64),
    homeShortName: fixture.homeShortName.slice(0, 8),
    awayShortName: fixture.awayShortName.slice(0, 8),
    kickoffTime: fixture.kickoffTime.slice(0, 40),
    predictedOutcome: fixture.prediction.predictedOutcome,
    predictedScore: fixture.prediction.mostLikelyScore.slice(0, 8),
    homeWin: clampProb(fixture.prediction.homeWin),
    draw: clampProb(fixture.prediction.draw),
    awayWin: clampProb(fixture.prediction.awayWin),
    homeXg: Math.max(0, Math.min(10, Math.round(fixture.prediction.homeXg * 100) / 100)),
    awayXg: Math.max(0, Math.min(10, Math.round(fixture.prediction.awayXg * 100) / 100)),
    modelVersion: fixture.prediction.modelVersion.slice(0, 48),
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'savedPredictions', docId), payload);
    return { id: docId, ...payload, createdAt: undefined };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeSavedPrediction(docId: string): Promise<void> {
  if (!isValidFirestoreId(docId)) throw new Error('Invalid document ID.');
  const path = `savedPredictions/${docId}`;
  try {
    await deleteDoc(doc(db, 'savedPredictions', docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------- Saved Tactical Boards (Optional Cloud Save — Building Requires No Sign-In) ----------

export interface SavedBoardDoc {
  id: string;
  userId: string;
  title: string;
  format: '4v4' | '5v5' | '7v7' | '9v9' | '11v11';
  phaseCount: number;
  boardData: string; // bounded serialized phases JSON (<= 100KB)
  createdAt?: Timestamp;
}

export async function listSavedBoards(uid: string): Promise<SavedBoardDoc[]> {
  if (!uid) return [];
  const path = 'tacticalBoards';
  try {
    const q = query(
      collection(db, path),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(25),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<SavedBoardDoc, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveTacticalBoard(
  uid: string,
  title: string,
  format: SavedBoardDoc['format'],
  phaseCount: number,
  phasesJson: string,
): Promise<SavedBoardDoc> {
  const safeId = `${uid.slice(0, 20)}_b${Date.now()}`;
  if (!isValidFirestoreId(safeId)) throw new Error('Invalid board identifier.');
  if (phasesJson.length > 90000) {
    throw new Error('Board animation is too large to save. Reduce phases or drawings.');
  }
  const cleanTitle = title.trim().slice(0, 80) || 'Untitled Practice';
  const payload = {
    userId: uid,
    title: cleanTitle,
    format,
    phaseCount: Math.max(1, Math.min(20, Math.round(phaseCount))),
    boardData: phasesJson,
    createdAt: serverTimestamp(),
  };
  const path = `tacticalBoards/${safeId}`;
  try {
    await setDoc(doc(db, 'tacticalBoards', safeId), payload);
    return { id: safeId, ...payload, createdAt: undefined };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteTacticalBoard(docId: string): Promise<void> {
  if (!isValidFirestoreId(docId)) throw new Error('Invalid board identifier.');
  const path = `tacticalBoards/${docId}`;
  try {
    await deleteDoc(doc(db, 'tacticalBoards', docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

