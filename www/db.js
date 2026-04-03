const DB = {
    users: [],
    favorites: []
};

window.onload = function () {
    loadData();
};

function loadData() {
    const u = localStorage.getItem("users");
    const f = localStorage.getItem("favorites");
    if (u) DB.users = JSON.parse(u);
    if (f) DB.favorites = JSON.parse(f);
}

function saveData() {
    localStorage.setItem("users", JSON.stringify(DB.users));
    localStorage.setItem("favorites", JSON.stringify(DB.favorites));
}

window.registerUser = function (username, password) {
    return new Promise((resolve, reject) => {
        if (DB.users.some(u => u.username === username))
            return reject("Username exists");
        DB.users.push({ username, password });
        saveData();
        resolve("Success");
    });
};

window.loginUser = function (username, password) {
    return new Promise((resolve, reject) => {
        const user = DB.users.find(u => u.username === username && u.password === password);
        if (!user) return reject("Invalid account");
        localStorage.loggedIn = "true";
        localStorage.currentUser = username;
        resolve("Success");
    });
};

window.logoutUser = function () {
    localStorage.clear();
    location.href = "index.html";
};

// FULL SCHOOL INFO
window.fetchRemoteSchools = function () {
    return fetch("https://raw.githubusercontent.com/Hipo/university-domains-list/master/world_universities_and_domains.json")
        .then(res => res.json())
        .then(data => {
            return data.map(item => ({
                name: item.name || "",
                country: item.country || "",
                state: item["state-province"] || "",
                domain: item.domains?.[0] || "",
                website: item.web_pages?.[0] || ""
            }));
        });
};

window.addFavorite = function (schoolName, schoolAddress) {
    return new Promise((resolve, reject) => {
        const user = localStorage.currentUser;
        if (!user) return reject("Login required");
        DB.favorites.push({
            id: Date.now(),
            username: user,
            school_name: schoolName,
            school_address: schoolAddress
        });
        saveData();
        resolve("Added");
    });
};

window.getFavorites = function () {
    return new Promise((resolve, reject) => {
        const user = localStorage.currentUser;
        if (!user) return reject("Login required");
        resolve(DB.favorites.filter(f => f.username === user));
    });
};

window.deleteFavorite = function (favId) {
    return new Promise((resolve, reject) => {
        DB.favorites = DB.favorites.filter(f => f.id !== favId);
        saveData();
        resolve("Removed");
    });
};