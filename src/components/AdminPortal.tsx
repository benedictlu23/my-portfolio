import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Download,
  LogOut,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { auth, isFirebaseConfigured } from '../firebase/config';
import {
  deleteCollectionDoc,
  getProjectImages,
  sanitizeImageSrc,
  saveProfileToFirestore,
  seedAllPortfolioToFirestore,
  slugifyId,
  uploadPortfolioImage,
  upsertAiNoteToFirestore,
  upsertCredentialToFirestore,
  upsertExperienceToFirestore,
  upsertProjectToFirestore,
  upsertSkillGroupToFirestore,
} from '../firebase/portfolioService';
import { compressImageToDataUrl } from '../utils/imageProcessor';
import { resolveAssistantEndpoint } from './AiPortfolioAssistant';
import { SEED_PORTFOLIO_DATA } from '../data/seedPortfolioData';
import type {
  AiKnowledgeNote,
  CredentialItem,
  CredentialKind,
  PortfolioData,
  PortfolioProfile,
  PortfolioProject,
  ProjectCategory,
  SkillGroup,
  WorkExperience,
} from '../types/portfolio';

type AdminTab =
  | 'profile'
  | 'projects'
  | 'experience'
  | 'credentials'
  | 'skills'
  | 'ai-notes'
  | 'settings';

interface AdminPortalProps {
  isOpen: boolean;
  onClose: () => void;
  portfolioData: PortfolioData;
  hasRemoteRecords: boolean;
  onLocalOverride: (nextData: PortfolioData | null) => void;
  onAdminAuthChange: (isAuthenticatedAdmin: boolean) => void;
}

export function AdminPortal({
  isOpen,
  onClose,
  portfolioData,
  hasRemoteRecords,
  onLocalOverride,
  onAdminAuthChange,
}: AdminPortalProps) {
  const [user, setUser] = useState<User | null>(null);
  const [localPreviewUnlocked, setLocalPreviewUnlocked] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [isAuthenticating, setIsAuthenticating] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>('profile');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Profile Draft
  const [profileDraft, setProfileDraft] = useState<PortfolioProfile>(portfolioData.profile);

  // Selected/Editing Project
  const [editingProject, setEditingProject] = useState<PortfolioProject | null>(null);
  const [isNewProject, setIsNewProject] = useState(false);

  // Selected/Editing Experience
  const [editingExp, setEditingExp] = useState<WorkExperience | null>(null);
  const [isNewExp, setIsNewExp] = useState(false);

  // Selected/Editing Credential
  const [editingCred, setEditingCred] = useState<CredentialItem | null>(null);
  const [isNewCred, setIsNewCred] = useState(false);

  // Selected/Editing Skill Group
  const [editingSkill, setEditingSkill] = useState<SkillGroup | null>(null);
  const [isNewSkill, setIsNewSkill] = useState(false);

  // Selected/Editing AI Note
  const [editingNote, setEditingNote] = useState<AiKnowledgeNote | null>(null);
  const [isNewNote, setIsNewNote] = useState(false);

  // Read-only server AI provider/gateway status
  const [assistantStatus, setAssistantStatus] = useState<{
    configured: boolean;
    provider: string;
    model: string | null;
    fallbackAvailable?: boolean;
  } | null>(null);
  const [isCheckingStatus, setIsCheckingStatus] = useState(false);

  const checkAssistantServerStatus = async () => {
    setIsCheckingStatus(true);
    try {
      const res = await fetch(resolveAssistantEndpoint());
      const contentType = res.headers.get('content-type') || '';
      if (!res.ok || !contentType.includes('application/json')) {
        setAssistantStatus({
          configured: false,
          provider: 'Static Host (No Server)',
          model: null,
        });
        return;
      }
      const data = (await res.json()) as {
        configured?: boolean;
        provider?: string;
        model?: string | null;
        fallbackAvailable?: boolean;
      };
      setAssistantStatus({
        configured: Boolean(data.configured),
        provider: data.provider || 'Unknown',
        model: data.model ?? null,
        fallbackAvailable: data.fallbackAvailable,
      });
    } catch {
      setAssistantStatus({
        configured: false,
        provider: 'Unreachable',
        model: null,
      });
    } finally {
      setIsCheckingStatus(false);
    }
  };

  useEffect(() => {
    setProfileDraft(portfolioData.profile);
  }, [portfolioData.profile]);

  useEffect(() => {
    if (isOpen && activeTab === 'settings') {
      void checkAssistantServerStatus();
    }
  }, [isOpen, activeTab]);

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      onAdminAuthChange(false);
      return;
    }
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      const isVerifiedAdmin = Boolean(nextUser && nextUser.emailVerified);
      onAdminAuthChange(isVerifiedAdmin);
    });
    return () => unsub();
  }, [onAdminAuthChange]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const isAuthenticated = isFirebaseConfigured ? Boolean(user) : localPreviewUnlocked;

  const notifySuccess = (msg: string) => {
    setErrorBanner(null);
    setStatusMessage(msg);
  };

  const notifyError = (err: unknown) => {
    setStatusMessage(null);
    setErrorBanner(err instanceof Error ? err.message : String(err));
  };

  const formatAuthError = (err: unknown, fallback: string): string => {
    const raw = err instanceof Error ? err.message : fallback;
    if (raw.includes('auth/unauthorized-domain')) {
      const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
      return `Domain "${host}" is not authorized in your Firebase Authentication settings. Add "${host}" under Firebase Console → Authentication → Settings → Authorized domains (or connect your own Firebase project via VITE_FIREBASE_* variables).`;
    }
    return raw;
  };

  const handleGoogleSignIn = async () => {
    if (!auth) return;
    setAuthError(null);
    setIsAuthenticating(true);
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
    } catch (err: unknown) {
      setAuthError(formatAuthError(err, 'Google sign-in failed.'));
    } finally {
      setIsAuthenticating(false);
    }
  };

  const handleEmailSignIn = async (e: FormEvent) => {
    e.preventDefault();
    if (!auth) return;
    setAuthError(null);
    setIsAuthenticating(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err: unknown) {
      setAuthError(formatAuthError(err, 'Email/password sign-in failed.'));
    } finally {
      setIsAuthenticating(false);
    }
  };

  const handleSignOut = async () => {
    if (isFirebaseConfigured && auth) {
      await signOut(auth);
    }
    setLocalPreviewUnlocked(false);
    setStatusMessage(null);
    setErrorBanner(null);
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      if (isFirebaseConfigured && user) {
        await saveProfileToFirestore(profileDraft);
        notifySuccess('Profile updated in Firestore.');
      } else {
        onLocalOverride({ ...portfolioData, profile: profileDraft });
        notifySuccess('Profile updated in Local Preview Mode.');
      }
    } catch (err) {
      notifyError(err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleAvatarUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setIsSaving(true);
    try {
      const url =
        isFirebaseConfigured && user
          ? await uploadPortfolioImage(file, 'profile')
          : await compressImageToDataUrl(file, 360, 0.82);

      const nextProfile = { ...profileDraft, avatarUrl: url };
      setProfileDraft(nextProfile);

      if (isFirebaseConfigured && user) {
        await saveProfileToFirestore(nextProfile);
        notifySuccess(
          url.startsWith('data:image/')
            ? 'Profile photo optimized and saved to Firestore.'
            : 'Profile photo uploaded to Firebase Storage and saved.'
        );
      } else {
        onLocalOverride({ ...portfolioData, profile: nextProfile });
        notifySuccess('Profile photo optimized and applied to Local Preview Mode.');
      }
    } catch (err) {
      notifyError(err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleProjectImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (selectedFiles.length === 0 || !editingProject) return;

    const existingGallery = getProjectImages(editingProject);
    const remainingSlots = Math.max(0, 6 - existingGallery.length);
    if (remainingSlots === 0) {
      notifyError('Maximum of 6 images per project reached. Remove one before uploading more.');
      return;
    }

    const filesToProcess = selectedFiles.slice(0, remainingSlots);
    setIsSaving(true);
    try {
      const uploadedUrls: string[] = [];
      for (const file of filesToProcess) {
        const url =
          isFirebaseConfigured && user
            ? await uploadPortfolioImage(file, 'projects', 110000)
            : await compressImageToDataUrl(file, 840, 0.78);
        if (url) uploadedUrls.push(url);
      }

      const nextGallery = [...existingGallery, ...uploadedUrls].slice(0, 6);
      setEditingProject((prev) =>
        prev
          ? {
              ...prev,
              galleryImages: nextGallery,
              imageUrl: nextGallery[0] ?? '',
            }
          : null
      );

      const skipped = selectedFiles.length - filesToProcess.length;
      notifySuccess(
        `${uploadedUrls.length} image${uploadedUrls.length === 1 ? '' : 's'} added${
          existingGallery.length === 0 ? ' (1st image set as Cover)' : ''
        }${skipped > 0 ? ` — ${skipped} skipped (6 max)` : ''}. Click Save Project to keep changes.`
      );
    } catch (err) {
      notifyError(err);
    } finally {
      setIsSaving(false);
    }
  };

  const updateProjectGallery = (nextGallery: string[]) => {
    setEditingProject((prev) =>
      prev
        ? {
            ...prev,
            galleryImages: nextGallery,
            imageUrl: nextGallery[0] ?? '',
          }
        : null
    );
  };

  const setProjectCoverImage = (idx: number) => {
    if (!editingProject) return;
    const current = getProjectImages(editingProject);
    if (idx <= 0 || idx >= current.length) return;
    const chosen = current[idx];
    const reordered = [chosen, ...current.filter((_, i) => i !== idx)];
    updateProjectGallery(reordered);
  };

  const moveProjectImage = (idx: number, direction: -1 | 1) => {
    if (!editingProject) return;
    const current = [...getProjectImages(editingProject)];
    const target = idx + direction;
    if (target < 0 || target >= current.length) return;
    [current[idx], current[target]] = [current[target], current[idx]];
    updateProjectGallery(current);
  };

  const removeProjectImage = (idx: number) => {
    if (!editingProject) return;
    const current = getProjectImages(editingProject);
    updateProjectGallery(current.filter((_, i) => i !== idx));
  };

  const handleSaveProject = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingProject) return;
    setIsSaving(true);
    try {
      const normalizedGallery = getProjectImages(editingProject);
      const normalized: PortfolioProject = {
        ...editingProject,
        id: editingProject.id || slugifyId(editingProject.title, 'project'),
        slug: slugifyId(editingProject.slug || editingProject.title, 'project'),
        galleryImages: normalizedGallery,
        imageUrl: normalizedGallery[0] ?? '',
      };
      if (isFirebaseConfigured && user) {
        await upsertProjectToFirestore(normalized, isNewProject);
        notifySuccess('Project saved to Firestore.');
      } else {
        const list = isNewProject
          ? [...portfolioData.projects, normalized]
          : portfolioData.projects.map((p) => (p.id === normalized.id ? normalized : p));
        onLocalOverride({
          ...portfolioData,
          projects: [...list].sort((a, b) => a.order - b.order),
        });
        notifySuccess('Project updated in Local Preview Mode.');
      }
      setEditingProject(null);
      setIsNewProject(false);
    } catch (err) {
      notifyError(err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteProject = async (id: string) => {
    setIsSaving(true);
    try {
      if (isFirebaseConfigured && user) {
        await deleteCollectionDoc('projects', id);
        notifySuccess('Project deleted.');
      } else {
        onLocalOverride({
          ...portfolioData,
          projects: portfolioData.projects.filter((p) => p.id !== id),
        });
        notifySuccess('Project removed in Local Preview Mode.');
      }
    } catch (err) {
      notifyError(err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleReorderProject = async (index: number, delta: -1 | 1) => {
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= portfolioData.projects.length) return;
    const reordered = [...portfolioData.projects];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIdx, 0, moved);
    const updated = reordered.map((item, idx) => ({ ...item, order: idx + 1 }));

    setIsSaving(true);
    try {
      if (isFirebaseConfigured && user) {
        await Promise.all(updated.map((p) => upsertProjectToFirestore(p, false)));
        notifySuccess('Project order saved.');
      } else {
        onLocalOverride({ ...portfolioData, projects: updated });
        notifySuccess('Project order updated.');
      }
    } catch (err) {
      notifyError(err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveExperience = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingExp) return;
    setIsSaving(true);
    try {
      const normalized: WorkExperience = {
        ...editingExp,
        id: editingExp.id || slugifyId(`${editingExp.role}-${editingExp.organization}`, 'exp'),
      };
      if (isFirebaseConfigured && user) {
        await upsertExperienceToFirestore(normalized, isNewExp);
        notifySuccess('Experience saved to Firestore.');
      } else {
        const list = isNewExp
          ? [...portfolioData.experiences, normalized]
          : portfolioData.experiences.map((item) => (item.id === normalized.id ? normalized : item));
        onLocalOverride({
          ...portfolioData,
          experiences: [...list].sort((a, b) => a.order - b.order),
        });
        notifySuccess('Experience updated in Local Preview Mode.');
      }
      setEditingExp(null);
      setIsNewExp(false);
    } catch (err) {
      notifyError(err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteExperience = async (id: string) => {
    setIsSaving(true);
    try {
      if (isFirebaseConfigured && user) {
        await deleteCollectionDoc('experiences', id);
        notifySuccess('Experience deleted.');
      } else {
        onLocalOverride({
          ...portfolioData,
          experiences: portfolioData.experiences.filter((item) => item.id !== id),
        });
        notifySuccess('Experience removed in Local Preview Mode.');
      }
    } catch (err) {
      notifyError(err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveCredential = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingCred) return;
    setIsSaving(true);
    try {
      const normalized: CredentialItem = {
        ...editingCred,
        id: editingCred.id || slugifyId(editingCred.title, 'cred'),
      };
      if (isFirebaseConfigured && user) {
        await upsertCredentialToFirestore(normalized, isNewCred);
        notifySuccess('Credential saved to Firestore.');
      } else {
        const list = isNewCred
          ? [...portfolioData.credentials, normalized]
          : portfolioData.credentials.map((item) => (item.id === normalized.id ? normalized : item));
        onLocalOverride({
          ...portfolioData,
          credentials: [...list].sort((a, b) => a.order - b.order),
        });
        notifySuccess('Credential updated in Local Preview Mode.');
      }
      setEditingCred(null);
      setIsNewCred(false);
    } catch (err) {
      notifyError(err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteCredential = async (id: string) => {
    setIsSaving(true);
    try {
      if (isFirebaseConfigured && user) {
        await deleteCollectionDoc('credentials', id);
        notifySuccess('Credential deleted.');
      } else {
        onLocalOverride({
          ...portfolioData,
          credentials: portfolioData.credentials.filter((item) => item.id !== id),
        });
        notifySuccess('Credential removed in Local Preview Mode.');
      }
    } catch (err) {
      notifyError(err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveSkillGroup = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingSkill) return;
    setIsSaving(true);
    try {
      const normalized: SkillGroup = {
        ...editingSkill,
        id: editingSkill.id || slugifyId(editingSkill.category, 'skill'),
      };
      if (isFirebaseConfigured && user) {
        await upsertSkillGroupToFirestore(normalized, isNewSkill);
        notifySuccess('Skill group saved to Firestore.');
      } else {
        const list = isNewSkill
          ? [...portfolioData.skillGroups, normalized]
          : portfolioData.skillGroups.map((item) => (item.id === normalized.id ? normalized : item));
        onLocalOverride({
          ...portfolioData,
          skillGroups: [...list].sort((a, b) => a.order - b.order),
        });
        notifySuccess('Skill group updated in Local Preview Mode.');
      }
      setEditingSkill(null);
      setIsNewSkill(false);
    } catch (err) {
      notifyError(err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteSkillGroup = async (id: string) => {
    setIsSaving(true);
    try {
      if (isFirebaseConfigured && user) {
        await deleteCollectionDoc('skill_groups', id);
        notifySuccess('Skill group deleted.');
      } else {
        onLocalOverride({
          ...portfolioData,
          skillGroups: portfolioData.skillGroups.filter((item) => item.id !== id),
        });
        notifySuccess('Skill group removed in Local Preview Mode.');
      }
    } catch (err) {
      notifyError(err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveAiNote = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingNote) return;
    setIsSaving(true);
    try {
      const normalized: AiKnowledgeNote = {
        ...editingNote,
        id: editingNote.id || slugifyId(editingNote.topic, 'note'),
      };
      if (isFirebaseConfigured && user) {
        await upsertAiNoteToFirestore(normalized, isNewNote);
        notifySuccess('AI knowledge note saved to Firestore.');
      } else {
        const list = isNewNote
          ? [...portfolioData.aiKnowledgeNotes, normalized]
          : portfolioData.aiKnowledgeNotes.map((item) =>
              item.id === normalized.id ? normalized : item
            );
        onLocalOverride({
          ...portfolioData,
          aiKnowledgeNotes: [...list].sort((a, b) => a.order - b.order),
        });
        notifySuccess('AI knowledge note updated in Local Preview Mode.');
      }
      setEditingNote(null);
      setIsNewNote(false);
    } catch (err) {
      notifyError(err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteAiNote = async (id: string) => {
    setIsSaving(true);
    try {
      if (isFirebaseConfigured && user) {
        await deleteCollectionDoc('ai_notes', id);
        notifySuccess('AI note deleted.');
      } else {
        onLocalOverride({
          ...portfolioData,
          aiKnowledgeNotes: portfolioData.aiKnowledgeNotes.filter((item) => item.id !== id),
        });
        notifySuccess('AI note removed in Local Preview Mode.');
      }
    } catch (err) {
      notifyError(err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleSyncToFirestore = async () => {
    setIsSaving(true);
    try {
      await seedAllPortfolioToFirestore(portfolioData);
      notifySuccess('All portfolio sections synced to Firestore.');
    } catch (err) {
      notifyError(err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(portfolioData, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'portfolio-seed.json';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    notifySuccess('Exported portfolio-seed.json.');
  };

  const handleImportJson = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsSaving(true);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as PortfolioData;
      if (!parsed.profile || !Array.isArray(parsed.projects)) {
        throw new Error('Invalid portfolio JSON format.');
      }
      if (isFirebaseConfigured && user) {
        await seedAllPortfolioToFirestore(parsed);
        notifySuccess('Imported JSON and pushed to Firestore.');
      } else {
        onLocalOverride(parsed);
        notifySuccess('Imported JSON into Local Preview Mode.');
      }
    } catch (err) {
      notifyError(err);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="admin-portal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Portfolio Content Vault"
        >
          <motion.div
            key="admin-portal-modal"
            initial={{ opacity: 0, scale: 0.97, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 12 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-[#E2E5E1] bg-[#F6F7F5] text-[#111315] shadow-2xl dark:border-[#222725] dark:bg-[#0B0D0E] dark:text-[#F1F5F9]"
          >
        <div className="flex items-center justify-between border-b border-[#E5E2DC] bg-white px-6 py-4 dark:border-[#2A2D2A] dark:bg-[#191B19]">
          <div>
            <p className="font-mono text-xs text-[#1E4D3B] dark:text-[#6EE7B7]">
              Private Content Console
            </p>
            <h2 className="font-serif text-xl font-medium">Portfolio CMS</h2>
          </div>
          <div className="flex items-center gap-3">
            {isAuthenticated && (
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-1.5 border border-[#E5E2DC] px-3 py-1.5 text-xs font-medium text-[#57534E] transition-colors hover:border-[#141413] hover:text-[#141413] dark:border-[#2A2D2A] dark:text-[#A8A29E] dark:hover:border-[#E7E5E0] dark:hover:text-[#E7E5E0]"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign Out</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Admin Console"
              className="inline-flex h-9 w-9 items-center justify-center border border-[#E5E2DC] text-[#57534E] transition-colors hover:border-[#141413] hover:text-[#141413] dark:border-[#2A2D2A] dark:text-[#A8A29E] dark:hover:border-[#E7E5E0] dark:hover:text-[#E7E5E0]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {!isAuthenticated ? (
          <div className="overflow-y-auto p-6 sm:p-10">
            <div className="mx-auto max-w-md border border-[#E5E2DC] bg-white p-6 dark:border-[#2A2D2A] dark:bg-[#191B19] sm:p-8">
              <h3 className="font-serif text-2xl font-medium">Admin Authentication</h3>
              {isFirebaseConfigured ? (
                <>
                  <p className="mt-2 text-sm text-[#57534E] dark:text-[#A8A29E]">
                    Sign in with Benedict&apos;s verified Google account or Firebase Email/Password
                    credentials to publish updates to Firestore and Storage.
                  </p>

                  <button
                    type="button"
                    disabled={isAuthenticating}
                    onClick={() => void handleGoogleSignIn()}
                    className="mt-6 flex w-full items-center justify-center gap-2 bg-[#1E4D3B] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#15382B] disabled:opacity-50 dark:bg-[#6EE7B7] dark:text-[#111211]"
                  >
                    <span>Continue with Google</span>
                  </button>

                  <div className="my-6 flex items-center gap-3 text-xs text-[#57534E] dark:text-[#A8A29E]">
                    <span className="h-px flex-1 bg-[#E5E2DC] dark:bg-[#2A2D2A]" />
                    <span>or Email &amp; Password</span>
                    <span className="h-px flex-1 bg-[#E5E2DC] dark:bg-[#2A2D2A]" />
                  </div>

                  <form onSubmit={handleEmailSignIn} className="space-y-4">
                    <div>
                      <label className="block font-mono text-xs text-[#57534E] dark:text-[#A8A29E]">
                        Email
                      </label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="mt-1 w-full border border-[#E5E2DC] bg-[#F7F6F2] px-3 py-2 text-sm focus:border-[#1E4D3B] focus:outline-none dark:border-[#2A2D2A] dark:bg-[#111211] dark:focus:border-[#6EE7B7]"
                      />
                    </div>
                    <div>
                      <label className="block font-mono text-xs text-[#57534E] dark:text-[#A8A29E]">
                        Password
                      </label>
                      <input
                        type="password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="mt-1 w-full border border-[#E5E2DC] bg-[#F7F6F2] px-3 py-2 text-sm focus:border-[#1E4D3B] focus:outline-none dark:border-[#2A2D2A] dark:bg-[#111211] dark:focus:border-[#6EE7B7]"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={isAuthenticating}
                      className="w-full border border-[#141413] bg-transparent px-4 py-2 text-sm font-medium transition-colors hover:bg-[#141413] hover:text-white disabled:opacity-50 dark:border-[#E7E5E0] dark:hover:bg-[#E7E5E0] dark:hover:text-[#111211]"
                    >
                      Sign In with Email
                    </button>
                  </form>
                </>
              ) : (
                <>
                  <p className="mt-2 text-sm leading-relaxed text-[#57534E] dark:text-[#A8A29E]">
                    Firebase environment keys (<code className="font-mono">VITE_FIREBASE_*</code>)
                    are not configured yet. You can open the Local Preview Mode editor to test
                    content edits and export updated JSON seed data for Git.
                  </p>
                  <button
                    type="button"
                    onClick={() => setLocalPreviewUnlocked(true)}
                    className="mt-6 w-full bg-[#1E4D3B] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#15382B] dark:bg-[#6EE7B7] dark:text-[#111211]"
                  >
                    Enter Local Preview Editor
                  </button>
                </>
              )}

              {authError && (
                <p className="mt-4 border border-red-300 bg-red-50 p-3 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300">
                  {authError}
                </p>
              )}
            </div>
          </div>
        ) : (
          <div className="flex flex-1 flex-col overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E2DC] bg-white px-6 py-2.5 dark:border-[#2A2D2A] dark:bg-[#191B19]">
              <div className="flex flex-wrap gap-1">
                {(
                  [
                    ['profile', 'Profile'],
                    ['projects', 'Projects'],
                    ['experience', 'Experience'],
                    ['credentials', 'Education & Certs'],
                    ['skills', 'Skills'],
                    ['ai-notes', 'AI Knowledge'],
                    ['settings', 'Settings'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setActiveTab(key)}
                    className={`px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      activeTab === key
                        ? 'bg-[#1E4D3B] text-white dark:bg-[#6EE7B7] dark:text-[#111211]'
                        : 'text-[#57534E] hover:text-[#141413] dark:text-[#A8A29E] dark:hover:text-[#E7E5E0]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <p className="font-mono text-[11px] text-[#57534E] dark:text-[#A8A29E]">
                {user ? `Signed in: ${user.email}` : 'Local Preview Mode'}
              </p>
            </div>

            {(statusMessage || errorBanner) && (
              <div className="border-b border-[#E5E2DC] px-6 py-2.5 text-xs dark:border-[#2A2D2A]">
                {statusMessage && (
                  <p className="text-[#1E4D3B] dark:text-[#6EE7B7]">{statusMessage}</p>
                )}
                {errorBanner && (
                  <p className="text-red-700 dark:text-red-400">{errorBanner}</p>
                )}
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-6">
              {isFirebaseConfigured && user && !hasRemoteRecords && (
                <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border border-[#E5E2DC] bg-white p-4 dark:border-[#2A2D2A] dark:bg-[#191B19]">
                  <p className="text-xs text-[#57534E] dark:text-[#A8A29E]">
                    Firestore is currently empty and displaying the verified seed data. Push the
                    initial seed records to Firestore to enable live cloud edits.
                  </p>
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => void handleSyncToFirestore()}
                    className="inline-flex items-center gap-1.5 bg-[#1E4D3B] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#15382B] disabled:opacity-50 dark:bg-[#6EE7B7] dark:text-[#111211]"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Initialize Firestore from Seed</span>
                  </button>
                </div>
              )}

              {/* PROFILE TAB */}
              {activeTab === 'profile' && (
                <form onSubmit={handleSaveProfile} className="space-y-5 border border-[#E5E2DC] bg-white p-6 dark:border-[#2A2D2A] dark:bg-[#191B19]">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block font-mono text-xs text-[#57534E] dark:text-[#A8A29E]">
                        Full Name
                      </label>
                      <input
                        type="text"
                        required
                        value={profileDraft.fullName}
                        onChange={(e) =>
                          setProfileDraft({ ...profileDraft, fullName: e.target.value })
                        }
                        className="mt-1 w-full border border-[#E5E2DC] bg-[#F7F6F2] px-3 py-2 text-sm dark:border-[#2A2D2A] dark:bg-[#111211]"
                      />
                    </div>
                    <div>
                      <label className="block font-mono text-xs text-[#57534E] dark:text-[#A8A29E]">
                        Display Name
                      </label>
                      <input
                        type="text"
                        required
                        value={profileDraft.displayName}
                        onChange={(e) =>
                          setProfileDraft({ ...profileDraft, displayName: e.target.value })
                        }
                        className="mt-1 w-full border border-[#E5E2DC] bg-[#F7F6F2] px-3 py-2 text-sm dark:border-[#2A2D2A] dark:bg-[#111211]"
                      />
                    </div>
                    <div>
                      <label className="block font-mono text-xs text-[#57534E] dark:text-[#A8A29E]">
                        Role Title
                      </label>
                      <input
                        type="text"
                        required
                        value={profileDraft.roleTitle}
                        onChange={(e) =>
                          setProfileDraft({ ...profileDraft, roleTitle: e.target.value })
                        }
                        className="mt-1 w-full border border-[#E5E2DC] bg-[#F7F6F2] px-3 py-2 text-sm dark:border-[#2A2D2A] dark:bg-[#111211]"
                      />
                    </div>
                    <div>
                      <label className="block font-mono text-xs text-[#57534E] dark:text-[#A8A29E]">
                        Location
                      </label>
                      <input
                        type="text"
                        required
                        value={profileDraft.location}
                        onChange={(e) =>
                          setProfileDraft({ ...profileDraft, location: e.target.value })
                        }
                        className="mt-1 w-full border border-[#E5E2DC] bg-[#F7F6F2] px-3 py-2 text-sm dark:border-[#2A2D2A] dark:bg-[#111211]"
                      />
                    </div>
                    <div>
                      <label className="block font-mono text-xs text-[#57534E] dark:text-[#A8A29E]">
                        Origin
                      </label>
                      <input
                        type="text"
                        value={profileDraft.origin || ''}
                        onChange={(e) =>
                          setProfileDraft({ ...profileDraft, origin: e.target.value })
                        }
                        className="mt-1 w-full border border-[#E5E2DC] bg-[#F7F6F2] px-3 py-2 text-sm dark:border-[#2A2D2A] dark:bg-[#111211]"
                      />
                    </div>
                    <div>
                      <label className="block font-mono text-xs text-[#57534E] dark:text-[#A8A29E]">
                        Public Contact Email (Optional)
                      </label>
                      <input
                        type="email"
                        value={profileDraft.contactEmail || ''}
                        onChange={(e) =>
                          setProfileDraft({ ...profileDraft, contactEmail: e.target.value })
                        }
                        className="mt-1 w-full border border-[#E5E2DC] bg-[#F7F6F2] px-3 py-2 text-sm dark:border-[#2A2D2A] dark:bg-[#111211]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-mono text-xs text-[#57534E] dark:text-[#A8A29E]">
                      Hero Headline
                    </label>
                    <input
                      type="text"
                      required
                      value={profileDraft.headline}
                      onChange={(e) =>
                        setProfileDraft({ ...profileDraft, headline: e.target.value })
                      }
                      className="mt-1 w-full border border-[#E5E2DC] bg-[#F7F6F2] px-3 py-2 text-sm dark:border-[#2A2D2A] dark:bg-[#111211]"
                    />
                  </div>

                  <div>
                    <label className="block font-mono text-xs text-[#57534E] dark:text-[#A8A29E]">
                      Editorial Bio
                    </label>
                    <textarea
                      rows={3}
                      required
                      value={profileDraft.bio}
                      onChange={(e) =>
                        setProfileDraft({ ...profileDraft, bio: e.target.value })
                      }
                      className="mt-1 w-full border border-[#E5E2DC] bg-[#F7F6F2] px-3 py-2 text-sm dark:border-[#2A2D2A] dark:bg-[#111211]"
                    />
                  </div>

                  <div>
                    <label className="block font-mono text-xs text-[#57534E] dark:text-[#A8A29E]">
                      GitHub Profile URLs (one per line)
                    </label>
                    <textarea
                      rows={2}
                      value={profileDraft.githubAccounts.join('\n')}
                      onChange={(e) =>
                        setProfileDraft({
                          ...profileDraft,
                          githubAccounts: e.target.value
                            .split('\n')
                            .map((s) => s.trim())
                            .filter(Boolean),
                        })
                      }
                      className="mt-1 w-full border border-[#E5E2DC] bg-[#F7F6F2] px-3 py-2 font-mono text-xs dark:border-[#2A2D2A] dark:bg-[#111211]"
                    />
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block font-mono text-xs text-[#57534E] dark:text-[#A8A29E]">
                        Profile Photo URL or Embedded Image
                      </label>
                      <input
                        type="text"
                        placeholder="https://... or upload an image file"
                        value={profileDraft.avatarUrl || ''}
                        onChange={(e) =>
                          setProfileDraft({ ...profileDraft, avatarUrl: e.target.value })
                        }
                        className="mt-1 w-full border border-[#E5E2DC] bg-[#F7F6F2] px-3 py-2 text-sm dark:border-[#2A2D2A] dark:bg-[#111211]"
                      />
                    </div>
                    <div>
                      <label className="block font-mono text-xs text-[#57534E] dark:text-[#A8A29E]">
                        Upload Profile Photo (Auto-optimized)
                      </label>
                      <div className="mt-1 flex flex-wrap items-center gap-3">
                        {sanitizeImageSrc(profileDraft.avatarUrl) && (
                          <img
                            src={sanitizeImageSrc(profileDraft.avatarUrl)}
                            alt="Profile preview"
                            referrerPolicy="no-referrer"
                            className="h-10 w-10 border border-[#E5E2DC] object-cover dark:border-[#2A2D2A]"
                          />
                        )}
                        <label className="inline-flex cursor-pointer items-center gap-2 border border-[#E5E2DC] bg-[#F7F6F2] px-3 py-2 text-xs font-medium hover:border-[#1E4D3B] dark:border-[#2A2D2A] dark:bg-[#111211]">
                          <Upload className="h-3.5 w-3.5" />
                          <span>{isSaving ? 'Processing...' : 'Choose Image File'}</span>
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp,image/gif"
                            onChange={(e) => void handleAvatarUpload(e)}
                            className="sr-only"
                          />
                        </label>
                        {profileDraft.avatarUrl && (
                          <button
                            type="button"
                            onClick={() => setProfileDraft({ ...profileDraft, avatarUrl: '' })}
                            className="border border-[#E5E2DC] px-2.5 py-2 text-xs text-red-700 hover:border-red-500 dark:border-[#2A2D2A] dark:text-red-400"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isSaving}
                    className="inline-flex items-center gap-2 bg-[#1E4D3B] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#15382B] disabled:opacity-50 dark:bg-[#6EE7B7] dark:text-[#111211]"
                  >
                    <Save className="h-4 w-4" />
                    <span>Save Profile</span>
                  </button>
                </form>
              )}

              {/* PROJECTS TAB */}
              {activeTab === 'projects' && (
                <div className="space-y-6">
                  <div className="flex items-center justify-between">
                    <h3 className="font-serif text-xl font-medium">Projects</h3>
                    <button
                      type="button"
                      onClick={() => {
                        setIsNewProject(true);
                        setEditingProject({
                          id: '',
                          title: '',
                          slug: '',
                          category: 'Full-Stack Web',
                          summary: '',
                          description: '',
                          problemSolved: '',
                          highlights: [],
                          stack: [],
                          liveUrl: '',
                          repoUrl: '',
                          imageUrl: '',
                          galleryImages: [],
                          featured: false,
                          published: true,
                          order: portfolioData.projects.length + 1,
                        });
                      }}
                      className="inline-flex items-center gap-1.5 bg-[#1E4D3B] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#15382B] dark:bg-[#6EE7B7] dark:text-[#111211]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>New Project</span>
                    </button>
                  </div>

                  {editingProject && (
                    <form
                      onSubmit={handleSaveProject}
                      className="space-y-4 border border-[#E5E2DC] bg-white p-6 dark:border-[#2A2D2A] dark:bg-[#191B19]"
                    >
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                          <label className="block font-mono text-xs text-[#57534E] dark:text-[#A8A29E]">
                            Title
                          </label>
                          <input
                            type="text"
                            required
                            value={editingProject.title}
                            onChange={(e) =>
                              setEditingProject({ ...editingProject, title: e.target.value })
                            }
                            className="mt-1 w-full border border-[#E5E2DC] bg-[#F7F6F2] px-3 py-2 text-sm dark:border-[#2A2D2A] dark:bg-[#111211]"
                          />
                        </div>
                        <div>
                          <label className="block font-mono text-xs text-[#57534E] dark:text-[#A8A29E]">
                            Category
                          </label>
                          <select
                            value={editingProject.category}
                            onChange={(e) =>
                              setEditingProject({
                                ...editingProject,
                                category: e.target.value as ProjectCategory,
                              })
                            }
                            className="mt-1 w-full border border-[#E5E2DC] bg-[#F7F6F2] px-3 py-2 text-sm dark:border-[#2A2D2A] dark:bg-[#111211]"
                          >
                            <option value="Full-Stack Web">Full-Stack Web</option>
                            <option value="SaaS & Mobile">SaaS &amp; Mobile</option>
                            <option value="Systems & ERP">Systems &amp; ERP</option>
                          </select>
                        </div>
                      </div>

                      <div>
                        <label className="block font-mono text-xs text-[#57534E] dark:text-[#A8A29E]">
                          Short Summary
                        </label>
                        <textarea
                          rows={2}
                          required
                          value={editingProject.summary}
                          onChange={(e) =>
                            setEditingProject({ ...editingProject, summary: e.target.value })
                          }
                          className="mt-1 w-full border border-[#E5E2DC] bg-[#F7F6F2] px-3 py-2 text-sm dark:border-[#2A2D2A] dark:bg-[#111211]"
                        />
                      </div>

                      <div>
                        <label className="block font-mono text-xs text-[#57534E] dark:text-[#A8A29E]">
                          Detailed Description
                        </label>
                        <textarea
                          rows={3}
                          required
                          value={editingProject.description}
                          onChange={(e) =>
                            setEditingProject({ ...editingProject, description: e.target.value })
                          }
                          className="mt-1 w-full border border-[#E5E2DC] bg-[#F7F6F2] px-3 py-2 text-sm dark:border-[#2A2D2A] dark:bg-[#111211]"
                        />
                      </div>

                      <div>
                        <label className="block font-mono text-xs text-[#57534E] dark:text-[#A8A29E]">
                          Problem &amp; Architectural Notes (Optional)
                        </label>
                        <textarea
                          rows={2}
                          value={editingProject.problemSolved || ''}
                          onChange={(e) =>
                            setEditingProject({ ...editingProject, problemSolved: e.target.value })
                          }
                          className="mt-1 w-full border border-[#E5E2DC] bg-[#F7F6F2] px-3 py-2 text-sm dark:border-[#2A2D2A] dark:bg-[#111211]"
                        />
                      </div>

                      <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                          <label className="block font-mono text-xs text-[#57534E] dark:text-[#A8A29E]">
                            Highlights (one per line)
                          </label>
                          <textarea
                            rows={3}
                            value={editingProject.highlights.join('\n')}
                            onChange={(e) =>
                              setEditingProject({
                                ...editingProject,
                                highlights: e.target.value
                                  .split('\n')
                                  .map((s) => s.trim())
                                  .filter(Boolean),
                              })
                            }
                            className="mt-1 w-full border border-[#E5E2DC] bg-[#F7F6F2] px-3 py-2 text-xs dark:border-[#2A2D2A] dark:bg-[#111211]"
                          />
                        </div>
                        <div>
                          <label className="block font-mono text-xs text-[#57534E] dark:text-[#A8A29E]">
                            Tech Stack (comma-separated)
                          </label>
                          <textarea
                            rows={3}
                            value={editingProject.stack.join(', ')}
                            onChange={(e) =>
                              setEditingProject({
                                ...editingProject,
                                stack: e.target.value
                                  .split(',')
                                  .map((s) => s.trim())
                                  .filter(Boolean),
                              })
                            }
                            className="mt-1 w-full border border-[#E5E2DC] bg-[#F7F6F2] px-3 py-2 text-xs dark:border-[#2A2D2A] dark:bg-[#111211]"
                          />
                        </div>
                      </div>

                      <div className="grid gap-4 sm:grid-cols-3">
                        <div>
                          <label className="block font-mono text-xs text-[#57534E] dark:text-[#A8A29E]">
                            Repository URL
                          </label>
                          <input
                            type="url"
                            value={editingProject.repoUrl || ''}
                            onChange={(e) =>
                              setEditingProject({ ...editingProject, repoUrl: e.target.value })
                            }
                            className="mt-1 w-full border border-[#E5E2DC] bg-[#F7F6F2] px-3 py-2 text-sm dark:border-[#2A2D2A] dark:bg-[#111211]"
                          />
                        </div>
                        <div>
                          <label className="block font-mono text-xs text-[#57534E] dark:text-[#A8A29E]">
                            Live URL
                          </label>
                          <input
                            type="url"
                            value={editingProject.liveUrl || ''}
                            onChange={(e) =>
                              setEditingProject({ ...editingProject, liveUrl: e.target.value })
                            }
                            className="mt-1 w-full border border-[#E5E2DC] bg-[#F7F6F2] px-3 py-2 text-sm dark:border-[#2A2D2A] dark:bg-[#111211]"
                          />
                        </div>
                        <div>
                          <label className="block font-mono text-xs text-[#57534E] dark:text-[#A8A29E]">
                            Project Screenshots (Up to 6 · 1st = Cover)
                          </label>
                          <div className="mt-1 flex items-center gap-2">
                            <label className="inline-flex flex-1 cursor-pointer items-center justify-center gap-2 border border-[#E5E2DC] bg-[#F7F6F2] px-3 py-2 text-xs font-medium hover:border-[#1E4D3B] dark:border-[#2A2D2A] dark:bg-[#111211]">
                              <Upload className="h-3.5 w-3.5" />
                              <span>
                                {isSaving ? 'Processing...' : 'Upload Screenshots'}
                              </span>
                              <input
                                type="file"
                                multiple
                                accept="image/png,image/jpeg,image/webp,image/gif"
                                onChange={(e) => void handleProjectImageUpload(e)}
                                className="sr-only"
                              />
                            </label>
                            {getProjectImages(editingProject).length > 0 && (
                              <button
                                type="button"
                                onClick={() => updateProjectGallery([])}
                                className="border border-[#E5E2DC] px-2.5 py-2 text-xs text-red-700 hover:border-red-500 dark:border-[#2A2D2A] dark:text-red-400"
                              >
                                Clear All
                              </button>
                            )}
                          </div>
                        </div>
                      </div>

                      {getProjectImages(editingProject).length > 0 && (
                        <div className="space-y-2 border border-[#E5E2DC] bg-[#F7F6F2] p-3.5 dark:border-[#2A2D2A] dark:bg-[#111211]">
                          <p className="font-mono text-[11px] text-[#57534E] dark:text-[#A8A29E]">
                            Gallery Order ({getProjectImages(editingProject).length}/6) — First
                            image is shown as the project Cover; all images tour as a carousel.
                          </p>
                          <div className="grid gap-3 sm:grid-cols-3">
                            {getProjectImages(editingProject).map((imgSrc, imgIdx) => (
                              <div
                                key={`edit-proj-img-${imgIdx}`}
                                className="flex flex-col justify-between border border-[#E5E2DC] bg-white p-2 dark:border-[#2A2D2A] dark:bg-[#191B19]"
                              >
                                <div className="relative aspect-video overflow-hidden bg-black/5">
                                  <img
                                    src={imgSrc}
                                    alt={`Project upload ${imgIdx + 1}`}
                                    referrerPolicy="no-referrer"
                                    className="h-full w-full object-cover"
                                  />
                                  {imgIdx === 0 && (
                                    <span className="absolute top-1.5 left-1.5 bg-[#1E4D3B] px-1.5 py-0.5 font-mono text-[10px] font-medium text-white dark:bg-[#6EE7B7] dark:text-[#111211]">
                                      Cover
                                    </span>
                                  )}
                                </div>
                                <div className="mt-2 flex items-center justify-between gap-1">
                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      disabled={imgIdx === 0}
                                      onClick={() => moveProjectImage(imgIdx, -1)}
                                      aria-label="Move image left"
                                      className="border border-[#E5E2DC] p-1 disabled:opacity-35 dark:border-[#2A2D2A]"
                                    >
                                      <ArrowLeft className="h-3 w-3" />
                                    </button>
                                    <button
                                      type="button"
                                      disabled={
                                        imgIdx === getProjectImages(editingProject).length - 1
                                      }
                                      onClick={() => moveProjectImage(imgIdx, 1)}
                                      aria-label="Move image right"
                                      className="border border-[#E5E2DC] p-1 disabled:opacity-35 dark:border-[#2A2D2A]"
                                    >
                                      <ArrowRight className="h-3 w-3" />
                                    </button>
                                  </div>
                                  <div className="flex items-center gap-1">
                                    {imgIdx > 0 && (
                                      <button
                                        type="button"
                                        onClick={() => setProjectCoverImage(imgIdx)}
                                        className="border border-[#E5E2DC] px-1.5 py-0.5 font-mono text-[10px] hover:border-[#1E4D3B] dark:border-[#2A2D2A]"
                                      >
                                        Set Cover
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => removeProjectImage(imgIdx)}
                                      aria-label="Remove image"
                                      className="border border-[#E5E2DC] p-1 text-red-700 hover:border-red-500 dark:border-[#2A2D2A] dark:text-red-400"
                                    >
                                      <X className="h-3 w-3" />
                                    </button>
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-6">
                        <label className="inline-flex items-center gap-2 text-xs">
                          <input
                            type="checkbox"
                            checked={editingProject.featured}
                            onChange={(e) =>
                              setEditingProject({ ...editingProject, featured: e.target.checked })
                            }
                          />
                          <span>Featured</span>
                        </label>
                        <label className="inline-flex items-center gap-2 text-xs">
                          <input
                            type="checkbox"
                            checked={editingProject.published}
                            onChange={(e) =>
                              setEditingProject({ ...editingProject, published: e.target.checked })
                            }
                          />
                          <span>Published</span>
                        </label>
                      </div>

                      <div className="flex items-center gap-3">
                        <button
                          type="submit"
                          disabled={isSaving}
                          className="bg-[#1E4D3B] px-4 py-2 text-xs font-medium text-white hover:bg-[#15382B] disabled:opacity-50 dark:bg-[#6EE7B7] dark:text-[#111211]"
                        >
                          Save Project
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingProject(null)}
                          className="border border-[#E5E2DC] px-4 py-2 text-xs font-medium dark:border-[#2A2D2A]"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  )}

                  <div className="space-y-3">
                    {portfolioData.projects.map((proj, idx) => (
                      <div
                        key={proj.id}
                        className="flex flex-wrap items-center justify-between gap-4 border border-[#E5E2DC] bg-white p-4 dark:border-[#2A2D2A] dark:bg-[#191B19]"
                      >
                        <div>
                          <p className="font-mono text-[11px] text-[#57534E] dark:text-[#A8A29E]">
                            {proj.category} · {proj.published ? 'Published' : 'Draft'}
                          </p>
                          <p className="font-serif text-lg font-medium">{proj.title}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={idx === 0 || isSaving}
                            onClick={() => void handleReorderProject(idx, -1)}
                            aria-label="Move up"
                            className="border border-[#E5E2DC] p-1.5 disabled:opacity-40 dark:border-[#2A2D2A]"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === portfolioData.projects.length - 1 || isSaving}
                            onClick={() => void handleReorderProject(idx, 1)}
                            aria-label="Move down"
                            className="border border-[#E5E2DC] p-1.5 disabled:opacity-40 dark:border-[#2A2D2A]"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setIsNewProject(false);
                              setEditingProject(proj);
                            }}
                            className="border border-[#E5E2DC] px-3 py-1.5 text-xs font-medium dark:border-[#2A2D2A]"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteProject(proj.id)}
                            aria-label={`Delete ${proj.title}`}
                            className="border border-[#E5E2DC] p-1.5 text-red-700 hover:border-red-400 dark:border-[#2A2D2A] dark:text-red-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* EXPERIENCE TAB */}
              {activeTab === 'experience' && (
                <div className="space-y-6">
                  <div className="flex items-center justify-between">
                    <h3 className="font-serif text-xl font-medium">Work Experience</h3>
                    <button
                      type="button"
                      onClick={() => {
                        setIsNewExp(true);
                        setEditingExp({
                          id: '',
                          role: '',
                          organization: '',
                          location: '',
                          period: '',
                          details: '',
                          highlights: [],
                          published: true,
                          order: portfolioData.experiences.length + 1,
                        });
                      }}
                      className="inline-flex items-center gap-1.5 bg-[#1E4D3B] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#15382B] dark:bg-[#6EE7B7] dark:text-[#111211]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>New Experience</span>
                    </button>
                  </div>

                  {editingExp && (
                    <form
                      onSubmit={handleSaveExperience}
                      className="space-y-4 border border-[#E5E2DC] bg-white p-6 dark:border-[#2A2D2A] dark:bg-[#191B19]"
                    >
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                          <label className="block font-mono text-xs text-[#57534E] dark:text-[#A8A29E]">
                            Role
                          </label>
                          <input
                            type="text"
                            required
                            value={editingExp.role}
                            onChange={(e) => setEditingExp({ ...editingExp, role: e.target.value })}
                            className="mt-1 w-full border border-[#E5E2DC] bg-[#F7F6F2] px-3 py-2 text-sm dark:border-[#2A2D2A] dark:bg-[#111211]"
                          />
                        </div>
                        <div>
                          <label className="block font-mono text-xs text-[#57534E] dark:text-[#A8A29E]">
                            Organization
                          </label>
                          <input
                            type="text"
                            required
                            value={editingExp.organization}
                            onChange={(e) =>
                              setEditingExp({ ...editingExp, organization: e.target.value })
                            }
                            className="mt-1 w-full border border-[#E5E2DC] bg-[#F7F6F2] px-3 py-2 text-sm dark:border-[#2A2D2A] dark:bg-[#111211]"
                          />
                        </div>
                        <div>
                          <label className="block font-mono text-xs text-[#57534E] dark:text-[#A8A29E]">
                            Period
                          </label>
                          <input
                            type="text"
                            required
                            value={editingExp.period}
                            onChange={(e) => setEditingExp({ ...editingExp, period: e.target.value })}
                            className="mt-1 w-full border border-[#E5E2DC] bg-[#F7F6F2] px-3 py-2 text-sm dark:border-[#2A2D2A] dark:bg-[#111211]"
                          />
                        </div>
                        <div>
                          <label className="block font-mono text-xs text-[#57534E] dark:text-[#A8A29E]">
                            Sort Order
                          </label>
                          <input
                            type="number"
                            min={0}
                            value={editingExp.order}
                            onChange={(e) =>
                              setEditingExp({ ...editingExp, order: Number(e.target.value) })
                            }
                            className="mt-1 w-full border border-[#E5E2DC] bg-[#F7F6F2] px-3 py-2 text-sm dark:border-[#2A2D2A] dark:bg-[#111211]"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block font-mono text-xs text-[#57534E] dark:text-[#A8A29E]">
                          Details
                        </label>
                        <textarea
                          rows={3}
                          required
                          value={editingExp.details}
                          onChange={(e) =>
                            setEditingExp({ ...editingExp, details: e.target.value })
                          }
                          className="mt-1 w-full border border-[#E5E2DC] bg-[#F7F6F2] px-3 py-2 text-sm dark:border-[#2A2D2A] dark:bg-[#111211]"
                        />
                      </div>
                      <label className="inline-flex items-center gap-2 text-xs">
                        <input
                          type="checkbox"
                          checked={editingExp.published}
                          onChange={(e) =>
                            setEditingExp({ ...editingExp, published: e.target.checked })
                          }
                        />
                        <span>Published</span>
                      </label>
                      <div className="flex gap-3">
                        <button
                          type="submit"
                          disabled={isSaving}
                          className="bg-[#1E4D3B] px-4 py-2 text-xs font-medium text-white dark:bg-[#6EE7B7] dark:text-[#111211]"
                        >
                          Save Experience
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingExp(null)}
                          className="border border-[#E5E2DC] px-4 py-2 text-xs font-medium dark:border-[#2A2D2A]"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  )}

                  <div className="space-y-3">
                    {portfolioData.experiences.map((exp) => (
                      <div
                        key={exp.id}
                        className="flex flex-wrap items-center justify-between gap-4 border border-[#E5E2DC] bg-white p-4 dark:border-[#2A2D2A] dark:bg-[#191B19]"
                      >
                        <div>
                          <p className="font-mono text-[11px] text-[#57534E] dark:text-[#A8A29E]">
                            {exp.period} · {exp.published ? 'Published' : 'Draft'}
                          </p>
                          <p className="font-serif text-lg font-medium">
                            {exp.role} — {exp.organization}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setIsNewExp(false);
                              setEditingExp(exp);
                            }}
                            className="border border-[#E5E2DC] px-3 py-1.5 text-xs font-medium dark:border-[#2A2D2A]"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteExperience(exp.id)}
                            aria-label={`Delete ${exp.role}`}
                            className="border border-[#E5E2DC] p-1.5 text-red-700 dark:border-[#2A2D2A] dark:text-red-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* CREDENTIALS TAB */}
              {activeTab === 'credentials' && (
                <div className="space-y-6">
                  <div className="flex items-center justify-between">
                    <h3 className="font-serif text-xl font-medium">
                      Education &amp; Certifications
                    </h3>
                    <button
                      type="button"
                      onClick={() => {
                        setIsNewCred(true);
                        setEditingCred({
                          id: '',
                          title: '',
                          issuer: '',
                          period: '',
                          details: '',
                          kind: 'Certification',
                          published: true,
                          order: portfolioData.credentials.length + 1,
                        });
                      }}
                      className="inline-flex items-center gap-1.5 bg-[#1E4D3B] px-3.5 py-2 text-xs font-medium text-white dark:bg-[#6EE7B7] dark:text-[#111211]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>New Credential</span>
                    </button>
                  </div>

                  {editingCred && (
                    <form
                      onSubmit={handleSaveCredential}
                      className="space-y-4 border border-[#E5E2DC] bg-white p-6 dark:border-[#2A2D2A] dark:bg-[#191B19]"
                    >
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                          <label className="block font-mono text-xs text-[#57534E] dark:text-[#A8A29E]">
                            Title
                          </label>
                          <input
                            type="text"
                            required
                            value={editingCred.title}
                            onChange={(e) =>
                              setEditingCred({ ...editingCred, title: e.target.value })
                            }
                            className="mt-1 w-full border border-[#E5E2DC] bg-[#F7F6F2] px-3 py-2 text-sm dark:border-[#2A2D2A] dark:bg-[#111211]"
                          />
                        </div>
                        <div>
                          <label className="block font-mono text-xs text-[#57534E] dark:text-[#A8A29E]">
                            Type
                          </label>
                          <select
                            value={editingCred.kind}
                            onChange={(e) =>
                              setEditingCred({
                                ...editingCred,
                                kind: e.target.value as CredentialKind,
                              })
                            }
                            className="mt-1 w-full border border-[#E5E2DC] bg-[#F7F6F2] px-3 py-2 text-sm dark:border-[#2A2D2A] dark:bg-[#111211]"
                          >
                            <option value="Education">Education</option>
                            <option value="Certification">Certification</option>
                          </select>
                        </div>
                        <div>
                          <label className="block font-mono text-xs text-[#57534E] dark:text-[#A8A29E]">
                            Institution / Issuer
                          </label>
                          <input
                            type="text"
                            required
                            value={editingCred.issuer}
                            onChange={(e) =>
                              setEditingCred({ ...editingCred, issuer: e.target.value })
                            }
                            className="mt-1 w-full border border-[#E5E2DC] bg-[#F7F6F2] px-3 py-2 text-sm dark:border-[#2A2D2A] dark:bg-[#111211]"
                          />
                        </div>
                        <div>
                          <label className="block font-mono text-xs text-[#57534E] dark:text-[#A8A29E]">
                            Period / Year
                          </label>
                          <input
                            type="text"
                            required
                            value={editingCred.period}
                            onChange={(e) =>
                              setEditingCred({ ...editingCred, period: e.target.value })
                            }
                            className="mt-1 w-full border border-[#E5E2DC] bg-[#F7F6F2] px-3 py-2 text-sm dark:border-[#2A2D2A] dark:bg-[#111211]"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block font-mono text-xs text-[#57534E] dark:text-[#A8A29E]">
                          Additional Details (Optional)
                        </label>
                        <textarea
                          rows={2}
                          value={editingCred.details || ''}
                          onChange={(e) =>
                            setEditingCred({ ...editingCred, details: e.target.value })
                          }
                          className="mt-1 w-full border border-[#E5E2DC] bg-[#F7F6F2] px-3 py-2 text-sm dark:border-[#2A2D2A] dark:bg-[#111211]"
                        />
                      </div>
                      <label className="inline-flex items-center gap-2 text-xs">
                        <input
                          type="checkbox"
                          checked={editingCred.published}
                          onChange={(e) =>
                            setEditingCred({ ...editingCred, published: e.target.checked })
                          }
                        />
                        <span>Published</span>
                      </label>
                      <div className="flex gap-3">
                        <button
                          type="submit"
                          disabled={isSaving}
                          className="bg-[#1E4D3B] px-4 py-2 text-xs font-medium text-white dark:bg-[#6EE7B7] dark:text-[#111211]"
                        >
                          Save Credential
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingCred(null)}
                          className="border border-[#E5E2DC] px-4 py-2 text-xs font-medium dark:border-[#2A2D2A]"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  )}

                  <div className="space-y-3">
                    {portfolioData.credentials.map((cred) => (
                      <div
                        key={cred.id}
                        className="flex flex-wrap items-center justify-between gap-4 border border-[#E5E2DC] bg-white p-4 dark:border-[#2A2D2A] dark:bg-[#191B19]"
                      >
                        <div>
                          <p className="font-mono text-[11px] text-[#57534E] dark:text-[#A8A29E]">
                            {cred.kind} · {cred.period} · {cred.published ? 'Published' : 'Draft'}
                          </p>
                          <p className="font-serif text-lg font-medium">{cred.title}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setIsNewCred(false);
                              setEditingCred(cred);
                            }}
                            className="border border-[#E5E2DC] px-3 py-1.5 text-xs font-medium dark:border-[#2A2D2A]"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteCredential(cred.id)}
                            aria-label={`Delete ${cred.title}`}
                            className="border border-[#E5E2DC] p-1.5 text-red-700 dark:border-[#2A2D2A] dark:text-red-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* SKILLS TAB */}
              {activeTab === 'skills' && (
                <div className="space-y-6">
                  <div className="flex items-center justify-between">
                    <h3 className="font-serif text-xl font-medium">Skill Categories</h3>
                    <button
                      type="button"
                      onClick={() => {
                        setIsNewSkill(true);
                        setEditingSkill({
                          id: '',
                          category: '',
                          items: [],
                          published: true,
                          order: portfolioData.skillGroups.length + 1,
                        });
                      }}
                      className="inline-flex items-center gap-1.5 bg-[#1E4D3B] px-3.5 py-2 text-xs font-medium text-white dark:bg-[#6EE7B7] dark:text-[#111211]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>New Category</span>
                    </button>
                  </div>

                  {editingSkill && (
                    <form
                      onSubmit={handleSaveSkillGroup}
                      className="space-y-4 border border-[#E5E2DC] bg-white p-6 dark:border-[#2A2D2A] dark:bg-[#191B19]"
                    >
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                          <label className="block font-mono text-xs text-[#57534E] dark:text-[#A8A29E]">
                            Category Name
                          </label>
                          <input
                            type="text"
                            required
                            value={editingSkill.category}
                            onChange={(e) =>
                              setEditingSkill({ ...editingSkill, category: e.target.value })
                            }
                            className="mt-1 w-full border border-[#E5E2DC] bg-[#F7F6F2] px-3 py-2 text-sm dark:border-[#2A2D2A] dark:bg-[#111211]"
                          />
                        </div>
                        <div>
                          <label className="block font-mono text-xs text-[#57534E] dark:text-[#A8A29E]">
                            Sort Order
                          </label>
                          <input
                            type="number"
                            min={0}
                            value={editingSkill.order}
                            onChange={(e) =>
                              setEditingSkill({ ...editingSkill, order: Number(e.target.value) })
                            }
                            className="mt-1 w-full border border-[#E5E2DC] bg-[#F7F6F2] px-3 py-2 text-sm dark:border-[#2A2D2A] dark:bg-[#111211]"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block font-mono text-xs text-[#57534E] dark:text-[#A8A29E]">
                          Skills (comma-separated)
                        </label>
                        <textarea
                          rows={3}
                          required
                          value={editingSkill.items.join(', ')}
                          onChange={(e) =>
                            setEditingSkill({
                              ...editingSkill,
                              items: e.target.value
                                .split(',')
                                .map((s) => s.trim())
                                .filter(Boolean),
                            })
                          }
                          className="mt-1 w-full border border-[#E5E2DC] bg-[#F7F6F2] px-3 py-2 text-sm dark:border-[#2A2D2A] dark:bg-[#111211]"
                        />
                      </div>
                      <label className="inline-flex items-center gap-2 text-xs">
                        <input
                          type="checkbox"
                          checked={editingSkill.published}
                          onChange={(e) =>
                            setEditingSkill({ ...editingSkill, published: e.target.checked })
                          }
                        />
                        <span>Published</span>
                      </label>
                      <div className="flex gap-3">
                        <button
                          type="submit"
                          disabled={isSaving}
                          className="bg-[#1E4D3B] px-4 py-2 text-xs font-medium text-white dark:bg-[#6EE7B7] dark:text-[#111211]"
                        >
                          Save Skill Group
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingSkill(null)}
                          className="border border-[#E5E2DC] px-4 py-2 text-xs font-medium dark:border-[#2A2D2A]"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  )}

                  <div className="space-y-3">
                    {portfolioData.skillGroups.map((group) => (
                      <div
                        key={group.id}
                        className="flex flex-wrap items-center justify-between gap-4 border border-[#E5E2DC] bg-white p-4 dark:border-[#2A2D2A] dark:bg-[#191B19]"
                      >
                        <div>
                          <p className="font-serif text-lg font-medium">{group.category}</p>
                          <p className="mt-1 font-mono text-xs text-[#57534E] dark:text-[#A8A29E]">
                            {group.items.join(' · ')}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setIsNewSkill(false);
                              setEditingSkill(group);
                            }}
                            className="border border-[#E5E2DC] px-3 py-1.5 text-xs font-medium dark:border-[#2A2D2A]"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteSkillGroup(group.id)}
                            aria-label={`Delete ${group.category}`}
                            className="border border-[#E5E2DC] p-1.5 text-red-700 dark:border-[#2A2D2A] dark:text-red-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* AI KNOWLEDGE SUPPLEMENT TAB */}
              {activeTab === 'ai-notes' && (
                <div className="space-y-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-serif text-xl font-medium">
                        AI Assistant Knowledge Supplement
                      </h3>
                      <p className="text-xs text-[#57534E] dark:text-[#A8A29E]">
                        Additional verified Q&amp;A notes injected directly into the AI assistant&apos;s
                        context.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setIsNewNote(true);
                        setEditingNote({
                          id: '',
                          topic: '',
                          answer: '',
                          published: true,
                          order: portfolioData.aiKnowledgeNotes.length + 1,
                        });
                      }}
                      className="inline-flex items-center gap-1.5 bg-[#1E4D3B] px-3.5 py-2 text-xs font-medium text-white dark:bg-[#6EE7B7] dark:text-[#111211]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add Note</span>
                    </button>
                  </div>

                  {editingNote && (
                    <form
                      onSubmit={handleSaveAiNote}
                      className="space-y-4 border border-[#E5E2DC] bg-white p-6 dark:border-[#2A2D2A] dark:bg-[#191B19]"
                    >
                      <div>
                        <label className="block font-mono text-xs text-[#57534E] dark:text-[#A8A29E]">
                          Topic / Question
                        </label>
                        <input
                          type="text"
                          required
                          value={editingNote.topic}
                          onChange={(e) =>
                            setEditingNote({ ...editingNote, topic: e.target.value })
                          }
                          className="mt-1 w-full border border-[#E5E2DC] bg-[#F7F6F2] px-3 py-2 text-sm dark:border-[#2A2D2A] dark:bg-[#111211]"
                        />
                      </div>
                      <div>
                        <label className="block font-mono text-xs text-[#57534E] dark:text-[#A8A29E]">
                          Verified Fact / Answer
                        </label>
                        <textarea
                          rows={3}
                          required
                          value={editingNote.answer}
                          onChange={(e) =>
                            setEditingNote({ ...editingNote, answer: e.target.value })
                          }
                          className="mt-1 w-full border border-[#E5E2DC] bg-[#F7F6F2] px-3 py-2 text-sm dark:border-[#2A2D2A] dark:bg-[#111211]"
                        />
                      </div>
                      <label className="inline-flex items-center gap-2 text-xs">
                        <input
                          type="checkbox"
                          checked={editingNote.published}
                          onChange={(e) =>
                            setEditingNote({ ...editingNote, published: e.target.checked })
                          }
                        />
                        <span>Include in AI Context</span>
                      </label>
                      <div className="flex gap-3">
                        <button
                          type="submit"
                          disabled={isSaving}
                          className="bg-[#1E4D3B] px-4 py-2 text-xs font-medium text-white dark:bg-[#6EE7B7] dark:text-[#111211]"
                        >
                          Save Note
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingNote(null)}
                          className="border border-[#E5E2DC] px-4 py-2 text-xs font-medium dark:border-[#2A2D2A]"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  )}

                  {portfolioData.aiKnowledgeNotes.length === 0 ? (
                    <div className="border border-dashed border-[#E5E2DC] p-6 text-xs text-[#57534E] dark:border-[#2A2D2A] dark:text-[#A8A29E]">
                      No supplemental Q&amp;A notes added yet. The AI assistant currently uses your
                      live profile, projects, experience, credentials, and skills.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {portfolioData.aiKnowledgeNotes.map((note) => (
                        <div
                          key={note.id}
                          className="flex flex-wrap items-center justify-between gap-4 border border-[#E5E2DC] bg-white p-4 dark:border-[#2A2D2A] dark:bg-[#191B19]"
                        >
                          <div>
                            <p className="font-serif text-base font-medium">{note.topic}</p>
                            <p className="mt-1 text-xs text-[#57534E] dark:text-[#A8A29E]">
                              {note.answer}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setIsNewNote(false);
                                setEditingNote(note);
                              }}
                              className="border border-[#E5E2DC] px-3 py-1.5 text-xs font-medium dark:border-[#2A2D2A]"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteAiNote(note.id)}
                              aria-label={`Delete ${note.topic}`}
                              className="border border-[#E5E2DC] p-1.5 text-red-700 dark:border-[#2A2D2A] dark:text-red-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* SETTINGS TAB */}
              {activeTab === 'settings' && (
                <div className="space-y-6">
                  <form
                    onSubmit={handleSaveProfile}
                    className="space-y-4 border border-[#E5E2DC] bg-white p-6 dark:border-[#2A2D2A] dark:bg-[#191B19]"
                  >
                    <div>
                      <h3 className="font-serif text-xl font-medium">
                        AI Assistant Description &amp; Behavior
                      </h3>
                      <p className="mt-1 text-xs text-[#57534E] dark:text-[#A8A29E]">
                        Customize the welcome description visitors see inside the floating AI chat
                        drawer and the custom persona instructions sent to the AI assistant.
                      </p>
                    </div>

                    <div>
                      <label className="block font-mono text-xs text-[#57534E] dark:text-[#A8A29E]">
                        AI Chat Welcome Description (Public Drawer Intro)
                      </label>
                      <textarea
                        rows={2}
                        maxLength={500}
                        placeholder="Ask anything about Benedict's Laravel ERP migrations, multi-tenant SaaS builds, LYR Marketing roles, education, or TESDA certifications. Unlisted details are never guessed."
                        value={profileDraft.aiDescription || ''}
                        onChange={(e) =>
                          setProfileDraft({ ...profileDraft, aiDescription: e.target.value })
                        }
                        className="mt-1 w-full border border-[#E5E2DC] bg-[#F7F6F2] px-3 py-2 text-sm dark:border-[#2A2D2A] dark:bg-[#111211]"
                      />
                    </div>

                    <div>
                      <label className="block font-mono text-xs text-[#57534E] dark:text-[#A8A29E]">
                        AI Assistant Instructions (Tone &amp; Focus Prompt)
                      </label>
                      <textarea
                        rows={3}
                        maxLength={1500}
                        placeholder="e.g., Emphasize Laravel legacy migrations, multi-tenant SaaS architecture, and Davao del Norte availability when visitors ask about hiring."
                        value={profileDraft.aiInstructions || ''}
                        onChange={(e) =>
                          setProfileDraft({ ...profileDraft, aiInstructions: e.target.value })
                        }
                        className="mt-1 w-full border border-[#E5E2DC] bg-[#F7F6F2] px-3 py-2 text-sm dark:border-[#2A2D2A] dark:bg-[#111211]"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={isSaving}
                      className="inline-flex items-center gap-2 bg-[#1E4D3B] px-4 py-2 text-xs font-medium text-white hover:bg-[#15382B] disabled:opacity-50 dark:bg-[#6EE7B7] dark:text-[#111211]"
                    >
                      <Save className="h-3.5 w-3.5" />
                      <span>Save AI Settings</span>
                    </button>
                  </form>

                  <div className="space-y-4 border border-[#E5E2DC] bg-white p-6 dark:border-[#2A2D2A] dark:bg-[#191B19]">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="font-serif text-xl font-medium">
                          Server AI Gateway &amp; Provider Status
                        </h3>
                        <p className="mt-1 text-xs text-[#57534E] dark:text-[#A8A29E]">
                          API keys and gateway credentials stay server-side only (in Railway{' '}
                          <code className="font-mono">Variables</code> or AI Studio{' '}
                          <code className="font-mono">Settings &gt; Secrets</code>).
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={isCheckingStatus}
                        onClick={() => void checkAssistantServerStatus()}
                        className="inline-flex items-center gap-1.5 border border-[#E5E2DC] px-3 py-1.5 text-xs font-medium hover:border-[#1E4D3B] disabled:opacity-50 dark:border-[#2A2D2A]"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        <span>{isCheckingStatus ? 'Checking...' : 'Check Status'}</span>
                      </button>
                    </div>

                    <div className="grid gap-3 border border-[#E5E2DC] bg-[#F7F6F2] p-4 text-xs dark:border-[#2A2D2A] dark:bg-[#111211] sm:grid-cols-3">
                      <div>
                        <p className="font-mono text-[11px] text-[#57534E] dark:text-[#A8A29E]">
                          Active Provider
                        </p>
                        <p className="mt-1 font-medium">
                          {assistantStatus?.provider ?? 'Checking...'}
                        </p>
                      </div>
                      <div>
                        <p className="font-mono text-[11px] text-[#57534E] dark:text-[#A8A29E]">
                          Active Model
                        </p>
                        <p className="mt-1 font-mono">{assistantStatus?.model || '—'}</p>
                      </div>
                      <div>
                        <p className="font-mono text-[11px] text-[#57534E] dark:text-[#A8A29E]">
                          Status
                        </p>
                        <p
                          className={`mt-1 font-medium ${
                            assistantStatus?.configured
                              ? 'text-[#1E4D3B] dark:text-[#6EE7B7]'
                              : 'text-amber-700 dark:text-amber-400'
                          }`}
                        >
                          {assistantStatus?.configured
                            ? assistantStatus.fallbackAvailable
                              ? 'Connected (Fallback Ready)'
                              : 'Connected'
                            : 'Not Configured'}
                        </p>
                      </div>
                    </div>

                    <div className="border border-[#E5E2DC] bg-[#F7F6F2] p-4 font-mono text-[11px] leading-relaxed text-[#57534E] dark:border-[#2A2D2A] dark:bg-[#111211] dark:text-[#A8A29E]">
                      <p className="font-semibold text-[#141413] dark:text-[#E7E5E0]">
                        Supported Server Environment Variables (Railway / Node Server):
                      </p>
                      <p className="mt-1.5">AI_GATEWAY_API_KEY=&lt;your-gateway-key&gt;</p>
                      <p>AI_GATEWAY_BASE_URL=&lt;your-gateway-v1-url&gt;</p>
                      <p>AI_GATEWAY_MODEL=gemini-3.5-flash-lite</p>
                      <p className="mt-1">GROQ_API_KEY=&lt;your-groq-key&gt;</p>
                      <p>GROQ_MODEL=llama-3.3-70b-versatile</p>
                      <p className="mt-1">GEMINI_API_KEY=&lt;optional-direct-fallback-key&gt;</p>
                    </div>
                  </div>

                  <div className="space-y-4 border border-[#E5E2DC] bg-white p-6 dark:border-[#2A2D2A] dark:bg-[#191B19]">
                    <div>
                      <h3 className="font-serif text-xl font-medium">
                        Seed Sync &amp; Git JSON Backup
                      </h3>
                      <p className="mt-1 text-sm text-[#57534E] dark:text-[#A8A29E]">
                        Export your active portfolio state to JSON for{' '}
                        <code className="font-mono">src/data/seedPortfolioData.ts</code> before
                        pushing to Git, or restore from a saved JSON snapshot.
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-3">
                      <button
                        type="button"
                        onClick={handleExportJson}
                        className="inline-flex items-center gap-2 bg-[#1E4D3B] px-4 py-2.5 text-xs font-medium text-white hover:bg-[#15382B] dark:bg-[#6EE7B7] dark:text-[#111211]"
                      >
                        <Download className="h-4 w-4" />
                        <span>Export JSON Seed</span>
                      </button>

                      <label className="inline-flex cursor-pointer items-center gap-2 border border-[#E5E2DC] px-4 py-2.5 text-xs font-medium hover:border-[#1E4D3B] dark:border-[#2A2D2A]">
                        <Upload className="h-4 w-4" />
                        <span>Import JSON</span>
                        <input
                          type="file"
                          accept="application/json"
                          onChange={(e) => void handleImportJson(e)}
                          className="sr-only"
                        />
                      </label>

                      {isFirebaseConfigured && user ? (
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() => void handleSyncToFirestore()}
                          className="inline-flex items-center gap-2 border border-[#E5E2DC] px-4 py-2.5 text-xs font-medium hover:border-[#1E4D3B] disabled:opacity-50 dark:border-[#2A2D2A]"
                        >
                          <RefreshCw className="h-4 w-4" />
                          <span>Push Current State to Firestore</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            onLocalOverride(null);
                            setProfileDraft(SEED_PORTFOLIO_DATA.profile);
                            notifySuccess('Reset Local Preview Mode back to verified seed data.');
                          }}
                          className="inline-flex items-center gap-2 border border-[#E5E2DC] px-4 py-2.5 text-xs font-medium dark:border-[#2A2D2A]"
                        >
                          <RefreshCw className="h-4 w-4" />
                          <span>Reset Local Preview</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
