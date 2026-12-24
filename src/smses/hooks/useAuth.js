import { useState, useEffect, useRef } from 'react';
import { auth } from '../../firebaseConfig';
import {
  signInAnonymously,
  onAuthStateChanged,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import { lastActivity, noteActivity } from './sharedActivity';
import { endSession, ensureSession, idleLimit, sessionEnded } from './staySignedIn';

// The first answer from Firebase on a page tells us whether someone was already signed in. useAuth runs in many
// components, so this is checked once for the whole page, not once for each.
let firstAnswer = true;
let ending = false;
export const resetPageCheck = () => { firstAnswer = true; ending = false; };

export const useAuth = () => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const WARNING_MS = 90 * 1000; // show warning 90 seconds before logout

  const lastActivityRef = useRef(Date.now());
  const timerRef = useRef(null);
  const warnTimerRef = useRef(null);
  const countdownIntervalRef = useRef(null);
  const userRef = useRef(null);
  const showIdleModalRef = useRef(false);

  const [showIdleModal, setShowIdleModal] = useState(false);
  const [idleSecondsLeft, setIdleSecondsLeft] = useState(0);

  const clearTimer = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const clearWarnTimer = () => {
    if (warnTimerRef.current) {
      clearTimeout(warnTimerRef.current);
      warnTimerRef.current = null;
    }
  };

  const stopCountdown = () => {
    if (countdownIntervalRef.current) {
      clearInterval(countdownIntervalRef.current);
      countdownIntervalRef.current = null;
    }
  };

  const updateIdleSeconds = () => {
    const last = lastActivity(lastActivityRef.current);
    if (Date.now() - last < idleLimit() - WARNING_MS) {
      // Active in another tab: no need to ask here.
      setShowIdleModal(false);
      showIdleModalRef.current = false;
      stopCountdown();
      scheduleInactivityTimer();
      return;
    }
    const deadline = last + idleLimit();
    const msLeft = Math.max(0, deadline - Date.now());
    setIdleSecondsLeft(Math.ceil(msLeft / 1000));
    if (msLeft <= 0) {
      setShowIdleModal(false);
      showIdleModalRef.current = false;
      stopCountdown();
    }
  };

  const startCountdown = () => {
    stopCountdown();
    updateIdleSeconds();
    countdownIntervalRef.current = setInterval(updateIdleSeconds, 1000);
  };

  const scheduleInactivityTimer = () => {
    clearTimer();
    clearWarnTimer();
    
    // Only schedule if user is currently logged in
    if (!userRef.current) return;
    
    const idleFor = () => Date.now() - lastActivity(lastActivityRef.current);
    const start = idleFor();

    // Schedule the actual logout
    timerRef.current = setTimeout(async () => {
      if (idleFor() < idleLimit()) return scheduleInactivityTimer(); // active in another tab
      // Clean up UI state first
      try {
        setShowIdleModal(false);
        showIdleModalRef.current = false;
      } catch (e) {
        /* ignore */
      }
      try {
        stopCountdown();
      } catch (e) {
        /* ignore */
      }

      // Sign out on inactivity
      try {
        await firebaseSignOut(auth);
      } catch (e) {
        console.warn('Error auto-signing out due to inactivity', e);
      }
    }, Math.max(0, idleLimit() - start));

    // Schedule warning modal
    const warnDelay = Math.max(0, idleLimit() - WARNING_MS - start);
    warnTimerRef.current = setTimeout(() => {
      if (idleFor() < idleLimit() - WARNING_MS) return scheduleInactivityTimer(); // active in another tab
      setShowIdleModal(true);
      showIdleModalRef.current = true; // Pause activity tracking
      startCountdown();
    }, warnDelay);
  };

  const handleActivity = () => {
    // Only track activity if user is currently logged in
    if (!userRef.current) return;

    // If idle warning modal is visible, ignore activity
    // User must explicitly choose to stay signed in
    if (showIdleModalRef.current) return;

    lastActivityRef.current = Date.now();
    noteActivity();
    scheduleInactivityTimer(); // Reset the inactivity timer
  };

  const activityEvents = [
    'mousemove',
    'keydown',
    'scroll',
    'click',
    'touchstart',
    'visibilitychange',
  ];

  const attachActivityListeners = () => {
    activityEvents.forEach((ev) => window.addEventListener(ev, handleActivity, { passive: true }));
  };

  const clearActivityListeners = () => {
    activityEvents.forEach((ev) => window.removeEventListener(ev, handleActivity));
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (u) => {
      if (u && ending) return; // the sign-out below is on its way
      if (u && firstAnswer && sessionEnded(u.uid)) {
        // Their session ended while the site was closed. Nothing is shown as signed in until the sign-out is done.
        firstAnswer = false;
        ending = true;
        try {
          await firebaseSignOut(auth);
        } catch (e) {
          console.warn('Could not end an old session', e);
        }
        return;
      }
      firstAnswer = false;
      ending = false;
      if (u) ensureSession(u.uid);
      else endSession();

      setUser(u);
      userRef.current = u;
      setLoading(false);
      
      // Clean up any existing timers
      clearTimer();
      clearWarnTimer();
      stopCountdown();
      
      // Reset modal state when signed out
      if (!u) {
        setShowIdleModal(false);
        showIdleModalRef.current = false;
      }
      
      // Start inactivity tracking when user is signed in
      if (u) {
        lastActivityRef.current = Date.now();
        noteActivity(Date.now(), true);
        scheduleInactivityTimer();
        
        // Firebase automatically refreshes tokens in the background
        // We don't need to manually refresh on sign-in
      }
    });

    // Attach global activity listeners once
    attachActivityListeners();

    return () => {
      unsubscribe();
      clearActivityListeners();
      clearTimer();
      clearWarnTimer();
      stopCountdown();
      setShowIdleModal(false);
      showIdleModalRef.current = false;
    };
    // empty deps: subscribe once
  }, []);

  const signInAnonymous = async () => {
    try {
      const result = await signInAnonymously(auth);
      return result.user;
    } catch (error) {
      console.error('Error signing in anonymously:', error);
      throw error;
    }
  };

  const signOut = async () => {
    try {
      await firebaseSignOut(auth);
      // Background sign-out from production database if authenticated
      try {
        const { productionAuth } = await import("../../productionConfig");
        const { signOut: signOutProd } = await import("firebase/auth");
        await signOutProd(productionAuth);
      } catch (prodErr) {
        console.warn("Background sign-out from Production Firebase failed:", prodErr);
      }
    } catch (error) {
      console.error('Error signing out:', error);
      throw error;
    }
  };

  const refreshSession = async () => {
    if (!userRef.current) return;
    
    try {
      // When user clicks "Stay signed in", we explicitly refresh the token
      // This ensures they get a fresh session and resets Firebase's internal timer
      await userRef.current.getIdToken(true);
      
      // Reset inactivity tracking
      lastActivityRef.current = Date.now();
      noteActivity(Date.now(), true);
      scheduleInactivityTimer();
      
      // Hide modal and resume activity tracking
      setShowIdleModal(false);
      showIdleModalRef.current = false;
      stopCountdown();
    } catch (e) {
      console.warn('refreshSession failed', e);
      throw e;
    }
  };

  return {
    user,
    loading,
    signInAnonymous,
    signOut,
    // idle modal helpers
    showIdleModal,
    idleSecondsLeft,
    refreshSession,
  };
};

export default useAuth;