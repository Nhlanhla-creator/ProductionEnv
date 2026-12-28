import { getFirestore } from 'firebase/firestore';
import { db as testingDb } from '../firebaseConfig';

// Import as named export
import { productionApp } from '../productionConfig';

class DatabaseService {
  constructor() {
    // For this visit only: a choice kept for good left the admin lists on live data without anyone noticing.
    this.currentDatabase = sessionStorage.getItem('selectedDatabase') || 'testing';
    localStorage.removeItem('selectedDatabase');
  }

  /** On bigmarketplace.africa the site's own database is the live one, so there is nothing to switch to. */
  onLiveSite() {
    return testingDb?.app?.options?.projectId === productionApp?.options?.projectId;
  }

  /** Are the admin lists showing real members? */
  showsLiveData() {
    return this.onLiveSite() || this.currentDatabase === 'production';
  }

  getCurrentDatabase() {
    return this.currentDatabase;
  }

  setDatabase(databaseType) {
    if (databaseType === 'testing' || databaseType === 'production') {
      this.currentDatabase = databaseType;
      sessionStorage.setItem('selectedDatabase', databaseType);
      return true;
    }
    return false;
  }

  toggleDatabase() {
    const newDatabase = this.currentDatabase === 'testing' ? 'production' : 'testing';
    this.setDatabase(newDatabase);
    return newDatabase; // callers compare the name, to warn before live data is changed
  }

  getFirestore() {
    if (this.currentDatabase === 'testing') {
      return testingDb;
    } else {
      // Use getFirestore with productionApp
      return getFirestore(productionApp);
    }
  }

  getDatabaseName() {
    return this.currentDatabase === 'testing'
      ? 'Testing Database'
      : 'Production Database';
  }
}

const databaseService = new DatabaseService();
export default databaseService;