import { db, storage } from '../firebaseConfig';
import { doc, getDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { ref, deleteObject } from 'firebase/storage';
import { getAuth } from 'firebase/auth';
import { getDocumentId, DOCUMENT_PATHS } from './documentMapping';
import { DOCUMENT_SYNC_CONFIG, getSyncConfig, getDocumentUrlFromAnyLocation, getNestedValue } from './documentLocations';
export { DOCUMENT_SYNC_CONFIG, getSyncConfig, getDocumentUrlFromAnyLocation };


/**
 * Upload a document with automatic synchronization
 */
export const uploadDocumentWithSync = async (docLabel, downloadURL, validationResult = null) => {
  const auth = getAuth();
  const user = auth.currentUser;
  
  if (!user) {
    throw new Error('User not authenticated');
  }

  try {
    const userDocRef = doc(db, "universalProfiles", user.uid);
    const userDoc = await getDoc(userDocRef);
    const currentData = userDoc.exists() ? userDoc.data() : {};
    
    const syncConfig = getSyncConfig(docLabel);
    const documentId = getDocumentId(docLabel);
    const timestamp = new Date().toISOString();
    
    // Build update data for all sync locations
    const updateData = {
      updatedAt: serverTimestamp()
    };
    
    // Add document URL and timestamp to all sync locations
    syncConfig.syncLocations.forEach(location => {
      const path = location.path.replace('[documentId]', documentId);
      const updatedAtPath = location.updatedAt.replace('[documentId]', documentId);
      
      updateData[path] = downloadURL;
      updateData[updatedAtPath] = timestamp;
    });
    
    // Add verification data if provided
    if (validationResult) {
      const previousVerification = currentData.verification?.[documentId] || {};
      const verification = {
        ...previousVerification,
        status: validationResult.status || previousVerification.status || "pending",
        message: validationResult.message || previousVerification.message || "",
        analysis: validationResult.analysis || validationResult.message || "",
        lastChecked: timestamp,
      };
      [
        "identifiedDocumentType",
        "extractedCompanyName",
        "missingLevel1Elements",
        "warnings",
      ].forEach((key) => {
        if (validationResult[key] !== undefined) verification[key] = validationResult[key];
      });
      updateData[`verification.${documentId}`] = verification;
    }
    
    // Apply the updates
    await updateDoc(userDocRef, updateData);
    
    return {
      success: true,
      syncConfig,
      updateData
    };
    
  } catch (error) {
    console.error('Error uploading document with sync:', error);
    throw new Error(`Failed to upload document: ${error.message}`);
  }
};

/**
 * Delete a document with automatic synchronization
 */
export const deleteDocumentWithSync = async (docLabel) => {
  const auth = getAuth();
  const user = auth.currentUser;
  
  if (!user) {
    throw new Error('User not authenticated');
  }

  try {
    const userDocRef = doc(db, "universalProfiles", user.uid);
    const userDoc = await getDoc(userDocRef);
    const currentData = userDoc.exists() ? userDoc.data() : {};
    
    const syncConfig = getSyncConfig(docLabel);
    const documentId = getDocumentId(docLabel);
    
    // Collect all URLs to delete from storage
    const urlsToDelete = new Set();
    
    // Check all sync locations for URLs
    syncConfig.syncLocations.forEach(location => {
      const path = location.path.replace('[documentId]', documentId);
      const url = getNestedValue(currentData, path);
      if (url && typeof url === 'string' && url.includes('firebase')) {
        urlsToDelete.add(url);
      }
    });
    
    // Delete from storage
    for (const url of urlsToDelete) {
      try {
        const fileRef = ref(storage, url);
        await deleteObject(fileRef);
      } catch (deleteError) {
        console.warn(`Could not delete document from storage (${docLabel}):`, deleteError);
      }
    }
    
    // Build update data to clear all sync locations
    const updateData = {
      updatedAt: serverTimestamp()
    };
    
    // Clear document URL and timestamp from all sync locations
    syncConfig.syncLocations.forEach(location => {
      const path = location.path.replace('[documentId]', documentId);
      const updatedAtPath = location.updatedAt.replace('[documentId]', documentId);
      
      updateData[path] = null;
      updateData[updatedAtPath] = null;
    });
    
    // Clear verification data
    updateData[`verification.${documentId}`] = null;
    
    // Apply the updates
    await updateDoc(userDocRef, updateData);
    
    return {
      success: true,
      syncConfig,
      deletedUrls: Array.from(urlsToDelete)
    };
    
  } catch (error) {
    console.error('Error deleting document with sync:', error);
    throw new Error(`Failed to delete document: ${error.message}`);
  }
};

/**
 * Sync existing document data across all locations
 */
export const syncDocumentLocations = async (docLabel) => {
  const auth = getAuth();
  const user = auth.currentUser;
  
  if (!user) {
    return { success: false, error: 'User not authenticated' };
  }

  try {
    const userDocRef = doc(db, "universalProfiles", user.uid);
    const userDoc = await getDoc(userDocRef);
    const currentData = userDoc.exists() ? userDoc.data() : {};
    
    const syncConfig = getSyncConfig(docLabel);
    const documentId = getDocumentId(docLabel);
    
    // Find the primary source URL (first non-null URL found)
    let primaryUrl = null;
    let primaryTimestamp = null;
    
    for (const location of syncConfig.syncLocations) {
      const path = location.path.replace('[documentId]', documentId);
      const url = getNestedValue(currentData, path);
      
      if (url && typeof url === 'string') {
        primaryUrl = url;
        const updatedAtPath = location.updatedAt.replace('[documentId]', documentId);
        primaryTimestamp = getNestedValue(currentData, updatedAtPath) || new Date().toISOString();
        break;
      }
    }
    
    // If no URL found, nothing to sync
    if (!primaryUrl) {
      return { success: true, message: 'No document found to sync' };
    }
    
    // Build update data to sync URL to all locations
    const updateData = {};
    let needsUpdate = false;
    
    syncConfig.syncLocations.forEach(location => {
      const path = location.path.replace('[documentId]', documentId);
      const updatedAtPath = location.updatedAt.replace('[documentId]', documentId);
      
      const currentUrl = getNestedValue(currentData, path);
      
      // If URL doesn't match primary URL, update it
      if (currentUrl !== primaryUrl) {
        updateData[path] = primaryUrl;
        updateData[updatedAtPath] = primaryTimestamp;
        needsUpdate = true;
      }
    });
    
    // Apply updates if needed
    if (needsUpdate) {
      updateData.updatedAt = serverTimestamp();
      await updateDoc(userDocRef, updateData);
      return { success: true, synced: true, updateData };
    }
    
    return { success: true, synced: false, message: 'Already in sync' };
    
  } catch (error) {
    console.error('Error syncing document locations:', error);
    return { success: false, error: error.message };
  }
};

/**
 * Sync all documents across the user's profile
 */
export const syncAllDocumentLocations = async () => {
  const auth = getAuth();
  const user = auth.currentUser;
  
  if (!user) {
    return { success: false, error: 'User not authenticated' };
  }

  try {
    const userDocRef = doc(db, "universalProfiles", user.uid);
    const userDoc = await getDoc(userDocRef);
    const currentData = userDoc.exists() ? userDoc.data() : {};
    
    const updateData = {};
    let totalUpdates = 0;
    
    // Process each document in sync config
    for (const [docLabel, config] of Object.entries(DOCUMENT_SYNC_CONFIG)) {
      if (docLabel === '_DEFAULT_') continue;
      
      const documentId = getDocumentId(docLabel);
      let primaryUrl = null;
      let primaryTimestamp = null;
      
      // Find primary URL
      for (const location of config.syncLocations) {
        const path = location.path.replace('[documentId]', documentId);
        const url = getNestedValue(currentData, path);
        
        if (url && typeof url === 'string') {
          primaryUrl = url;
          const updatedAtPath = location.updatedAt.replace('[documentId]', documentId);
          primaryTimestamp = getNestedValue(currentData, updatedAtPath) || new Date().toISOString();
          break;
        }
      }
      
      // Sync to all locations if primary URL found
      if (primaryUrl) {
        config.syncLocations.forEach(location => {
          const path = location.path.replace('[documentId]', documentId);
          const updatedAtPath = location.updatedAt.replace('[documentId]', documentId);
          
          const currentUrl = getNestedValue(currentData, path);
          
          if (currentUrl !== primaryUrl) {
            updateData[path] = primaryUrl;
            updateData[updatedAtPath] = primaryTimestamp;
            totalUpdates++;
          }
        });
      }
    }
    
    // Apply updates if any
    if (totalUpdates > 0) {
      updateData.updatedAt = serverTimestamp();
      await updateDoc(userDocRef, updateData);
      return { success: true, synced: true, totalUpdates, updateData };
    }
    
    return { success: true, synced: false, message: 'All documents already in sync' };
    
  } catch (error) {
    console.error('Error syncing all document locations:', error);
    return { success: false, error: error.message };
  }
};

export default {
  DOCUMENT_SYNC_CONFIG,
  getSyncConfig,
  uploadDocumentWithSync,
  deleteDocumentWithSync,
  syncDocumentLocations,
  syncAllDocumentLocations,
  getDocumentUrlFromAnyLocation
};