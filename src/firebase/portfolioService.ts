import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { auth, db, isFirebaseConfigured, storage } from './config';
import { SEED_PORTFOLIO_DATA } from '../data/seedPortfolioData';
import { compressImageToDataUrl } from '../utils/imageProcessor';
import type {
  AiKnowledgeNote,
  CredentialItem,
  PortfolioData,
  PortfolioProfile,
  PortfolioProject,
  SkillGroup,
  WorkExperience,
} from '../types/portfolio';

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
  path: string | null
): never {
  const currentUser = auth?.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: currentUser?.uid ?? null,
      email: currentUser?.email ?? null,
      emailVerified: currentUser?.emailVerified ?? null,
      isAnonymous: currentUser?.isAnonymous ?? null,
      tenantId: currentUser?.tenantId ?? null,
      providerInfo:
        currentUser?.providerData?.map((provider) => ({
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

function clampString(val: string | undefined, max: number): string {
  return (val ?? '').trim().slice(0, max);
}

function clampArray(arr: string[] | undefined, maxItems: number, maxLen = 160): string[] {
  return (arr ?? [])
    .map((s) => s.trim().slice(0, maxLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

export function slugifyId(input: string, fallbackPrefix = 'item'): string {
  const cleaned = input
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  return cleaned || `${fallbackPrefix}-${Date.now()}`;
}

const SAFE_RASTER_DATA_URL_RE = /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/i;

export function sanitizeHttpUrl(url?: string): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function sanitizeImageSrc(url?: string): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (SAFE_RASTER_DATA_URL_RE.test(trimmed)) {
    return trimmed;
  }
  return sanitizeHttpUrl(trimmed);
}

export function getProjectImages(
  project: Pick<PortfolioProject, 'imageUrl' | 'galleryImages'>
): string[] {
  const seen = new Set<string>();
  const ordered: string[] = [];

  for (const raw of [...(project.galleryImages ?? []), project.imageUrl ?? '']) {
    const clean = sanitizeImageSrc(raw);
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      ordered.push(clean);
    }
  }
  return ordered.slice(0, 6);
}

function sanitizeProjectGalleryForStorage(
  gallery?: string[],
  coverFallback?: string
): { coverUrl: string; galleryImages: string[] } {
  const merged = getProjectImages({ galleryImages: gallery, imageUrl: coverFallback });
  let totalBytes = 0;
  const bounded: string[] = [];

  for (const item of merged) {
    if (item.length > 350000) continue;
    if (totalBytes + item.length > 780000) break;
    bounded.push(item);
    totalBytes += item.length;
  }

  return {
    coverUrl: bounded[0] ?? '',
    galleryImages: bounded,
  };
}

export function subscribeToPortfolio(
  includeDrafts: boolean,
  onData: (data: PortfolioData, hasRemoteRecords: boolean, isHydrated: boolean) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!isFirebaseConfigured || !db) {
    onData(SEED_PORTFOLIO_DATA, false, true);
    return () => {};
  }

  let latestProfile: PortfolioProfile | null = null;
  let latestProjects: PortfolioProject[] | null = null;
  let latestExperiences: WorkExperience[] | null = null;
  let latestCredentials: CredentialItem[] | null = null;
  let latestSkillGroups: SkillGroup[] | null = null;
  let latestAiNotes: AiKnowledgeNote[] | null = null;
  const settledListeners = new Set<string>();
  let forceHydrated = false;
  const hydrationTimer = setTimeout(() => {
    if (!forceHydrated) {
      forceHydrated = true;
      emit();
    }
  }, 1800);

  const markSettled = (key: string) => {
    settledListeners.add(key);
    emit();
  };

  const emit = () => {
    const isHydrated = forceHydrated || settledListeners.size >= 5;
    const hasRemote = Boolean(
      latestProfile ||
        (latestProjects && latestProjects.length > 0) ||
        (latestExperiences && latestExperiences.length > 0) ||
        (latestCredentials && latestCredentials.length > 0) ||
        (latestSkillGroups && latestSkillGroups.length > 0) ||
        (latestAiNotes && latestAiNotes.length > 0)
    );

    const sortByOrder = <T extends { order: number }>(items: T[]) =>
      [...items].sort((a, b) => a.order - b.order);

    const merged: PortfolioData = {
      profile: latestProfile ?? SEED_PORTFOLIO_DATA.profile,
      projects:
        latestProjects && latestProjects.length > 0
          ? sortByOrder(latestProjects)
          : SEED_PORTFOLIO_DATA.projects,
      experiences:
        latestExperiences && latestExperiences.length > 0
          ? sortByOrder(latestExperiences)
          : SEED_PORTFOLIO_DATA.experiences,
      credentials:
        latestCredentials && latestCredentials.length > 0
          ? sortByOrder(latestCredentials)
          : SEED_PORTFOLIO_DATA.credentials,
      skillGroups:
        latestSkillGroups && latestSkillGroups.length > 0
          ? sortByOrder(latestSkillGroups)
          : SEED_PORTFOLIO_DATA.skillGroups,
      aiKnowledgeNotes:
        latestAiNotes && latestAiNotes.length > 0
          ? sortByOrder(latestAiNotes)
          : SEED_PORTFOLIO_DATA.aiKnowledgeNotes,
    };

    onData(merged, hasRemote, isHydrated);
  };

  const reportErr = (err: unknown, op: OperationType, path: string, key?: string) => {
    const wrapped = err instanceof Error ? err : new Error(String(err));
    if (onError) onError(wrapped);
    console.warn(`Firestore listener (${op} ${path}):`, wrapped.message);
    if (key) markSettled(key);
  };

  const unsubs: Unsubscribe[] = [];

  unsubs.push(
    onSnapshot(
      doc(db, 'portfolio_profile', 'main'),
      (snap) => {
        if (snap.exists()) {
          const d = snap.data() as PortfolioProfile;
          latestProfile = {
            fullName: d.fullName || SEED_PORTFOLIO_DATA.profile.fullName,
            displayName: d.displayName || SEED_PORTFOLIO_DATA.profile.displayName,
            roleTitle: d.roleTitle || SEED_PORTFOLIO_DATA.profile.roleTitle,
            headline: d.headline || SEED_PORTFOLIO_DATA.profile.headline,
            bio: d.bio || SEED_PORTFOLIO_DATA.profile.bio,
            location: d.location || SEED_PORTFOLIO_DATA.profile.location,
            origin: d.origin ?? '',
            contactEmail: d.contactEmail ?? '',
            avatarUrl: d.avatarUrl ?? '',
            githubAccounts: Array.isArray(d.githubAccounts) ? d.githubAccounts : [],
            aiDescription: d.aiDescription ?? '',
            aiInstructions: d.aiInstructions ?? '',
          };
        } else {
          latestProfile = null;
        }
        markSettled('profile');
      },
      (err) => reportErr(err, OperationType.GET, 'portfolio_profile/main', 'profile')
    )
  );

  const buildQuery = (colName: string) =>
    includeDrafts
      ? query(collection(db!, colName))
      : query(collection(db!, colName), where('published', '==', true));

  unsubs.push(
    onSnapshot(
      buildQuery('projects'),
      (snap) => {
        latestProjects = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            title: String(d.title ?? ''),
            slug: String(d.slug ?? docSnap.id),
            category: d.category,
            summary: String(d.summary ?? ''),
            description: String(d.description ?? ''),
            problemSolved: d.problemSolved ? String(d.problemSolved) : '',
            highlights: Array.isArray(d.highlights) ? d.highlights.map(String) : [],
            stack: Array.isArray(d.stack) ? d.stack.map(String) : [],
            liveUrl: d.liveUrl ? String(d.liveUrl) : '',
            repoUrl: d.repoUrl ? String(d.repoUrl) : '',
            imageUrl: d.imageUrl ? String(d.imageUrl) : '',
            galleryImages: Array.isArray(d.galleryImages) ? d.galleryImages.map(String) : [],
            featured: Boolean(d.featured),
            published: Boolean(d.published),
            order: typeof d.order === 'number' ? d.order : 0,
          };
        });
        markSettled('projects');
      },
      (err) => reportErr(err, OperationType.LIST, 'projects', 'projects')
    )
  );

  unsubs.push(
    onSnapshot(
      buildQuery('experiences'),
      (snap) => {
        latestExperiences = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            role: String(d.role ?? ''),
            organization: String(d.organization ?? ''),
            location: d.location ? String(d.location) : '',
            period: String(d.period ?? ''),
            details: String(d.details ?? ''),
            highlights: Array.isArray(d.highlights) ? d.highlights.map(String) : [],
            published: Boolean(d.published),
            order: typeof d.order === 'number' ? d.order : 0,
          };
        });
        markSettled('experiences');
      },
      (err) => reportErr(err, OperationType.LIST, 'experiences', 'experiences')
    )
  );

  unsubs.push(
    onSnapshot(
      buildQuery('credentials'),
      (snap) => {
        latestCredentials = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            title: String(d.title ?? ''),
            issuer: String(d.issuer ?? ''),
            period: String(d.period ?? ''),
            details: d.details ? String(d.details) : '',
            kind: d.kind === 'Education' ? 'Education' : 'Certification',
            published: Boolean(d.published),
            order: typeof d.order === 'number' ? d.order : 0,
          };
        });
        markSettled('credentials');
      },
      (err) => reportErr(err, OperationType.LIST, 'credentials', 'credentials')
    )
  );

  unsubs.push(
    onSnapshot(
      buildQuery('skill_groups'),
      (snap) => {
        latestSkillGroups = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            category: String(d.category ?? ''),
            items: Array.isArray(d.items) ? d.items.map(String) : [],
            published: Boolean(d.published),
            order: typeof d.order === 'number' ? d.order : 0,
          };
        });
        markSettled('skill_groups');
      },
      (err) => reportErr(err, OperationType.LIST, 'skill_groups', 'skill_groups')
    )
  );

  unsubs.push(
    onSnapshot(
      buildQuery('ai_notes'),
      (snap) => {
        latestAiNotes = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            topic: String(d.topic ?? ''),
            answer: String(d.answer ?? ''),
            published: Boolean(d.published),
            order: typeof d.order === 'number' ? d.order : 0,
          };
        });
        emit();
      },
      (err) => reportErr(err, OperationType.LIST, 'ai_notes')
    )
  );

  return () => {
    clearTimeout(hydrationTimer);
    unsubs.forEach((u) => u());
  };
}

function requireFirebaseAdmin(): { database: NonNullable<typeof db>; uid: string } {
  if (!isFirebaseConfigured || !db || !auth?.currentUser) {
    throw new Error('Firebase authentication is required for remote writes.');
  }
  return { database: db, uid: auth.currentUser.uid };
}

export async function saveProfileToFirestore(profile: PortfolioProfile): Promise<void> {
  const { database, uid } = requireFirebaseAdmin();
  const path = 'portfolio_profile/main';
  try {
    await setDoc(doc(database, 'portfolio_profile', 'main'), {
      fullName: clampString(profile.fullName, 120) || 'Benedict Asehan Lu',
      displayName: clampString(profile.displayName, 80) || 'Benedict A. Lu',
      roleTitle: clampString(profile.roleTitle, 160),
      headline: clampString(profile.headline, 280),
      bio: clampString(profile.bio, 1500),
      location: clampString(profile.location, 160),
      origin: clampString(profile.origin, 160),
      contactEmail: clampString(profile.contactEmail, 160),
      avatarUrl: clampString(sanitizeImageSrc(profile.avatarUrl), 250000),
      githubAccounts: clampArray(profile.githubAccounts, 10, 300),
      aiDescription: clampString(profile.aiDescription, 500),
      aiInstructions: clampString(profile.aiInstructions, 1500),
      updatedAt: serverTimestamp(),
      updatedBy: uid,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

async function upsertDocumentWithAudit(
  collectionName: string,
  id: string,
  fields: Record<string, unknown>,
  isNew: boolean
): Promise<void> {
  const { database, uid } = requireFirebaseAdmin();
  const path = `${collectionName}/${id}`;
  const docRef = doc(database, collectionName, id);
  try {
    const existingSnap = isNew ? null : await getDoc(docRef);
    if (!existingSnap || !existingSnap.exists()) {
      await setDoc(docRef, {
        ...fields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        authorUid: uid,
      });
    } else {
      await updateDoc(docRef, {
        ...fields,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function upsertProjectToFirestore(
  project: PortfolioProject,
  isNew: boolean
): Promise<void> {
  const id = slugifyId(project.id || project.slug || project.title, 'project');
  const slug = slugifyId(project.slug || project.title, 'project');
  const { coverUrl, galleryImages } = sanitizeProjectGalleryForStorage(
    project.galleryImages,
    project.imageUrl
  );
  await upsertDocumentWithAudit(
    'projects',
    id,
    {
      title: clampString(project.title, 160),
      slug,
      category: project.category,
      summary: clampString(project.summary, 500),
      description: clampString(project.description, 3000),
      problemSolved: clampString(project.problemSolved, 1500),
      highlights: clampArray(project.highlights, 10, 240),
      stack: clampArray(project.stack, 20, 80),
      liveUrl: clampString(project.liveUrl, 500),
      repoUrl: clampString(project.repoUrl, 500),
      imageUrl: coverUrl,
      galleryImages,
      featured: Boolean(project.featured),
      published: Boolean(project.published),
      order: Math.max(0, Math.min(10000, Math.round(project.order))),
    },
    isNew
  );
}

export async function deleteCollectionDoc(collectionName: string, id: string): Promise<void> {
  const { database } = requireFirebaseAdmin();
  const path = `${collectionName}/${id}`;
  try {
    await deleteDoc(doc(database, collectionName, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertExperienceToFirestore(
  exp: WorkExperience,
  isNew: boolean
): Promise<void> {
  const id = slugifyId(exp.id || `${exp.role}-${exp.organization}`, 'exp');
  await upsertDocumentWithAudit(
    'experiences',
    id,
    {
      role: clampString(exp.role, 140),
      organization: clampString(exp.organization, 160),
      location: clampString(exp.location, 140),
      period: clampString(exp.period, 100),
      details: clampString(exp.details, 1500),
      highlights: clampArray(exp.highlights, 10, 240),
      published: Boolean(exp.published),
      order: Math.max(0, Math.min(10000, Math.round(exp.order))),
    },
    isNew
  );
}

export async function upsertCredentialToFirestore(
  cred: CredentialItem,
  isNew: boolean
): Promise<void> {
  const id = slugifyId(cred.id || cred.title, 'cred');
  await upsertDocumentWithAudit(
    'credentials',
    id,
    {
      title: clampString(cred.title, 180),
      issuer: clampString(cred.issuer, 200),
      period: clampString(cred.period, 80),
      details: clampString(cred.details, 800),
      kind: cred.kind,
      published: Boolean(cred.published),
      order: Math.max(0, Math.min(10000, Math.round(cred.order))),
    },
    isNew
  );
}

export async function upsertSkillGroupToFirestore(
  group: SkillGroup,
  isNew: boolean
): Promise<void> {
  const id = slugifyId(group.id || group.category, 'skill');
  await upsertDocumentWithAudit(
    'skill_groups',
    id,
    {
      category: clampString(group.category, 120),
      items: clampArray(group.items, 30, 100),
      published: Boolean(group.published),
      order: Math.max(0, Math.min(10000, Math.round(group.order))),
    },
    isNew
  );
}

export async function upsertAiNoteToFirestore(
  note: AiKnowledgeNote,
  isNew: boolean
): Promise<void> {
  const id = slugifyId(note.id || note.topic, 'note');
  await upsertDocumentWithAudit(
    'ai_notes',
    id,
    {
      topic: clampString(note.topic, 160),
      answer: clampString(note.answer, 1500),
      published: Boolean(note.published),
      order: Math.max(0, Math.min(10000, Math.round(note.order))),
    },
    isNew
  );
}

export async function seedAllPortfolioToFirestore(data: PortfolioData): Promise<void> {
  const { database, uid } = requireFirebaseAdmin();
  await saveProfileToFirestore(data.profile);

  for (const proj of data.projects) {
    const { coverUrl, galleryImages } = sanitizeProjectGalleryForStorage(
      proj.galleryImages,
      proj.imageUrl
    );
    await setDoc(doc(database, 'projects', slugifyId(proj.id, 'project')), {
      title: clampString(proj.title, 160),
      slug: slugifyId(proj.slug || proj.title, 'project'),
      category: proj.category,
      summary: clampString(proj.summary, 500),
      description: clampString(proj.description, 3000),
      problemSolved: clampString(proj.problemSolved, 1500),
      highlights: clampArray(proj.highlights, 10, 240),
      stack: clampArray(proj.stack, 20, 80),
      liveUrl: clampString(proj.liveUrl, 500),
      repoUrl: clampString(proj.repoUrl, 500),
      imageUrl: coverUrl,
      galleryImages,
      featured: Boolean(proj.featured),
      published: Boolean(proj.published),
      order: proj.order,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      authorUid: uid,
    });
  }

  for (const exp of data.experiences) {
    await setDoc(doc(database, 'experiences', slugifyId(exp.id, 'exp')), {
      role: clampString(exp.role, 140),
      organization: clampString(exp.organization, 160),
      location: clampString(exp.location, 140),
      period: clampString(exp.period, 100),
      details: clampString(exp.details, 1500),
      highlights: clampArray(exp.highlights, 10, 240),
      published: Boolean(exp.published),
      order: exp.order,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      authorUid: uid,
    });
  }

  for (const cred of data.credentials) {
    await setDoc(doc(database, 'credentials', slugifyId(cred.id, 'cred')), {
      title: clampString(cred.title, 180),
      issuer: clampString(cred.issuer, 200),
      period: clampString(cred.period, 80),
      details: clampString(cred.details, 800),
      kind: cred.kind,
      published: Boolean(cred.published),
      order: cred.order,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      authorUid: uid,
    });
  }

  for (const group of data.skillGroups) {
    await setDoc(doc(database, 'skill_groups', slugifyId(group.id, 'skill')), {
      category: clampString(group.category, 120),
      items: clampArray(group.items, 30, 100),
      published: Boolean(group.published),
      order: group.order,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      authorUid: uid,
    });
  }

  for (const note of data.aiKnowledgeNotes) {
    await setDoc(doc(database, 'ai_notes', slugifyId(note.id, 'note')), {
      topic: clampString(note.topic, 160),
      answer: clampString(note.answer, 1500),
      published: Boolean(note.published),
      order: note.order,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      authorUid: uid,
    });
  }
}

export async function uploadPortfolioImage(
  file: File,
  folder: 'profile' | 'projects',
  maxCharsOverride?: number
): Promise<string> {
  if (!file.type.startsWith('image/') || file.type === 'image/svg+xml') {
    throw new Error('Only PNG, JPG, WebP, or GIF image files are supported.');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Image must be smaller than 10 MB.');
  }

  const maxDimension = folder === 'profile' ? 360 : 840;
  const maxChars = maxCharsOverride ?? (folder === 'profile' ? 240000 : 120000);

  if (isFirebaseConfigured && storage && auth?.currentUser) {
    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]+/g, '-').slice(0, 64);
      const path = `portfolio/${folder}/${Date.now()}-${safeName}`;
      const storageRef = ref(storage, path);

      const uploadTask = (async () => {
        await uploadBytes(storageRef, file, { contentType: file.type });
        return getDownloadURL(storageRef);
      })();

      const timeoutPromise = new Promise<never>((_, reject) => {
        setTimeout(() => reject(new Error('Storage upload timed out.')), 4500);
      });

      const downloadUrl = await Promise.race([uploadTask, timeoutPromise]);
      if (downloadUrl) {
        return downloadUrl;
      }
    } catch (storageErr) {
      console.warn(
        'Firebase Storage unavailable or unauthorized; compressing image for direct storage.',
        storageErr
      );
    }
  }

  let dataUrl = await compressImageToDataUrl(file, maxDimension, 0.78);
  if (dataUrl.length > maxChars) {
    dataUrl = await compressImageToDataUrl(file, Math.round(maxDimension * 0.72), 0.66);
  }
  if (dataUrl.length > maxChars) {
    dataUrl = await compressImageToDataUrl(file, Math.round(maxDimension * 0.55), 0.55);
  }
  if (dataUrl.length > maxChars) {
    throw new Error('Image is still too large after compression. Please pick a smaller image.');
  }
  return dataUrl;
}
