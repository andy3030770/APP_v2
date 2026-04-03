/**
 * Dual Storage Database
 * Browser environment: localStorage (stable for testing)
 * Cordova environment: SQLite (real native database)
 * All public API functions remain the same.
 */
const DB = {
  users: [],
  favorites: [],
  storageType: "local", // "local" or "sqlite"
  sqliteDb: null
};

/**
 * Initialize on page load
 */
document.addEventListener("DOMContentLoaded", () => {
  document.addEventListener("deviceready", onCordovaReady, false);

  setTimeout(() => {
    if (DB.storageType !== "sqlite") {
      loadLocalData();
    }
  }, 100);
});

/**
 * Cordova SQLite initialization
 */
function onCordovaReady() {
  DB.storageType = "sqlite";
  DB.sqliteDb = window.sqlitePlugin.openDatabase({
    name: "university_app.db",
    location: "default"
  });
  createTables();
}

// -----------------------------------------------------------------------------
// SQLite Table Setup
// -----------------------------------------------------------------------------
function createTables() {
  DB.sqliteDb.transaction((tx) => {
    // Users table
    tx.executeSql(`
      CREATE TABLE IF NOT EXISTS users (
        username TEXT PRIMARY KEY,
        password TEXT NOT NULL
      );
    `);

    // Favorites table
    tx.executeSql(`
      CREATE TABLE IF NOT EXISTS favorites (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT NOT NULL,
        school_name TEXT NOT NULL,
        school_address TEXT NOT NULL
      );
    `);
  });
}

// -----------------------------------------------------------------------------
// localStorage (Browser Development)
// -----------------------------------------------------------------------------
function loadLocalData() {
  try {
    const userData = localStorage.getItem("users");
    const favData = localStorage.getItem("favorites");

    DB.users = userData ? JSON.parse(userData) : [];
    DB.favorites = favData ? JSON.parse(favData) : [];
  } catch (e) {
    DB.users = [];
    DB.favorites = [];
  }
}

function saveLocalData() {
  localStorage.setItem("users", JSON.stringify(DB.users));
  localStorage.setItem("favorites", JSON.stringify(DB.favorites));
}

// -----------------------------------------------------------------------------
// Register User (works in both modes)
// -----------------------------------------------------------------------------
window.registerUser = function (username, password) {
  if (DB.storageType === "local") {
    return new Promise((resolve, reject) => {
      loadLocalData();
      const exists = DB.users.some((u) => u.username === username);
      if (exists) return reject("Username already exists");

      DB.users.push({ username, password });
      saveLocalData();
      resolve("Registration successful");
    });
  } else {
    return new Promise((resolve, reject) => {
      DB.sqliteDb.transaction((tx) => {
        tx.executeSql(
          "SELECT * FROM users WHERE username = ?",
          [username],
          (_, res) => {
            if (res.rows.length > 0) return reject("Username already exists");
            tx.executeSql(
              "INSERT INTO users (username, password) VALUES (?, ?)",
              [username, password],
              () => resolve("Registration successful"),
              (_, err) => reject(err.message)
            );
          }
        );
      });
    });
  }
};

// -----------------------------------------------------------------------------
// Login User
// -----------------------------------------------------------------------------
window.loginUser = function (username, password) {
  if (DB.storageType === "local") {
    return new Promise((resolve, reject) => {
      loadLocalData();
      const user = DB.users.find(
        (u) => u.username === username && u.password === password
      );
      if (!user) return reject("Invalid username or password");

      localStorage.setItem("loggedIn", "true");
      localStorage.setItem("currentUser", username);
      resolve("Login successful");
    });
  } else {
    return new Promise((resolve, reject) => {
      DB.sqliteDb.transaction((tx) => {
        tx.executeSql(
          "SELECT * FROM users WHERE username = ? AND password = ?",
          [username, password],
          (_, res) => {
            if (res.rows.length === 0) return reject("Invalid username or password");
            localStorage.setItem("loggedIn", "true");
            localStorage.setItem("currentUser", username);
            resolve("Login successful");
          },
          (_, err) => reject(err.message)
        );
      });
    });
  }
};

// -----------------------------------------------------------------------------
// Logout
// -----------------------------------------------------------------------------
window.logoutUser = function () {
  localStorage.removeItem("loggedIn");
  localStorage.removeItem("currentUser");
  window.location.href = "index.html";
};

// -----------------------------------------------------------------------------
// Fetch university list from API
// -----------------------------------------------------------------------------
window.fetchRemoteSchools = function () {
  return fetch(
    "https://raw.githubusercontent.com/Hipo/university-domains-list/master/world_universities_and_domains.json"
  )
    .then((res) => res.json())
    .then((data) => {
      return data.map((item) => ({
        name: item.name || "",
        country: item.country || "",
        state: item["state-province"] || "",
        domain: item.domains?.[0] || "",
        website: item.web_pages?.[0] || ""
      }));
    });
};

// -----------------------------------------------------------------------------
// Add Favorite
// -----------------------------------------------------------------------------
window.addFavorite = function (schoolName, schoolAddress) {
  const user = localStorage.getItem("currentUser");
  if (!user) return Promise.reject("Login required");

  if (DB.storageType === "local") {
    return new Promise((resolve) => {
      loadLocalData();
      DB.favorites.push({
        id: Date.now(),
        username: user,
        school_name: schoolName,
        school_address: schoolAddress
      });
      saveLocalData();
      resolve("Favorite added");
    });
  } else {
    return new Promise((resolve, reject) => {
      DB.sqliteDb.transaction((tx) => {
        tx.executeSql(
          "INSERT INTO favorites (username, school_name, school_address) VALUES (?, ?, ?)",
          [user, schoolName, schoolAddress],
          () => resolve("Favorite added"),
          (_, err) => reject(err.message)
        );
      });
    });
  }
};

// -----------------------------------------------------------------------------
// Get My Favorites
// -----------------------------------------------------------------------------
window.getFavorites = function () {
  const user = localStorage.getItem("currentUser");
  if (!user) return Promise.reject("Login required");

  if (DB.storageType === "local") {
    loadLocalData();
    return Promise.resolve(DB.favorites.filter((f) => f.username === user));
  } else {
    return new Promise((resolve, reject) => {
      DB.sqliteDb.transaction((tx) => {
        tx.executeSql(
          "SELECT * FROM favorites WHERE username = ?",
          [user],
          (_, res) => {
            const list = [];
            for (let i = 0; i < res.rows.length; i++) {
              list.push(res.rows.item(i));
            }
            resolve(list);
          },
          (_, err) => reject(err.message)
        );
      });
    });
  }
};

// -----------------------------------------------------------------------------
// Delete Favorite
// -----------------------------------------------------------------------------
window.deleteFavorite = function (favId) {
  if (DB.storageType === "local") {
    return new Promise((resolve) => {
      loadLocalData();
      DB.favorites = DB.favorites.filter((f) => f.id != favId);
      saveLocalData();
      resolve("Favorite removed");
    });
  } else {
    return new Promise((resolve, reject) => {
      DB.sqliteDb.transaction((tx) => {
        tx.executeSql(
          "DELETE FROM favorites WHERE id = ?",
          [favId],
          () => resolve("Favorite removed"),
          (_, err) => reject(err.message)
        );
      });
    });
  }
};