import { openDB, type IDBPDatabase } from 'idb';
import type { Project } from '../types';

const DB_NAME = 'toc-lab-db';
const STORE = 'projects';
let dbPromise: Promise<IDBPDatabase> | null = null;

function getDB(): Promise<IDBPDatabase> {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, 1, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id' });
      },
    });
  }
  return dbPromise;
}

export async function dbGetAllProjects(): Promise<Project[]> {
  const db = await getDB();
  return (await db.getAll(STORE)) as Project[];
}

export async function dbGetProject(id: string): Promise<Project | undefined> {
  const db = await getDB();
  return (await db.get(STORE, id)) as Project | undefined;
}

export async function dbPutProject(project: Project): Promise<void> {
  const db = await getDB();
  await db.put(STORE, project);
}

export async function dbDeleteProject(id: string): Promise<void> {
  const db = await getDB();
  await db.delete(STORE, id);
}
