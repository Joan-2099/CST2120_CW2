import { loadFeed } from './feed.js';

//Vistaboard front end: login, register, logout and switching views
const STUDENT_ID = 'M01081319';
const BASE_PATH = `/${STUDENT_ID}`;

//The two big sections
const authView = document.getElementById('auth-view');
const appView = document.getElementById('app-view');

//Login and register boxes
const loginBox = document.getElementById('login-box');
const registerBox = document.getElementById('register-box');
const loginMessage = document.getElementById('login-message');
const registerMessage = document.getElementById('register-message');

//Show and hide sections
const showAuth = () => {
  authView.classList.remove('hidden');
  appView.classList.add('hidden');
};

const showApp = () => {
  authView.classList.add('hidden');
  appView.classList.remove('hidden');
};

const showLoginBox = () => {
  loginBox.classList.remove('hidden');
  registerBox.classList.add('hidden');
};

const showRegisterBox = () => {
  registerBox.classList.remove('hidden');
  loginBox.classList.add('hidden');
};

// Show one view (feed, search, ...) and highlight its sidebar button
const showView = (viewId) => {
  document.querySelectorAll('.view').forEach((view) => {
    view.classList.toggle('hidden', view.id !== viewId);
  });
  document.querySelectorAll('.side-btn[data-view]').forEach((button) => {
    button.classList.toggle('active', button.dataset.view === viewId);
  });
};

// Talking to the server
// Sends JSON to the server and returns whether it worked, plus the reply
const sendJson = async (path, method, body) => {
  const response = await fetch(`${BASE_PATH}${path}`, {
    method: method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  const data = await response.json();
  return { ok: response.ok, data: data };
};

// On page load, ask the server if we are already logged in
const checkLogin = async () => {
  try {
    const response = await fetch(`${BASE_PATH}/login`);
    const data = await response.json();
    if (data.loggedIn) {
      showApp();
      showView('feed-view');
      loadFeed();
    } else {
      showAuth();
    }
  } catch (error) {
    showAuth();
  }
};

//Register 
const register = async () => {
  const name = document.getElementById('register-name').value;
  const email = document.getElementById('register-email').value;
  const password = document.getElementById('register-password').value;
  const confirm = document.getElementById('register-confirm').value;

  if(password.length<8){
    registerMessage.textContent = 'Password should be atleast 8 characters long.';
    return;
  }
  if (!/[a-z]/.test(password)) {
    registerMessage.textContent = 'Password needs a lowercase letter.';
    return;
  }
  if (!/[A-Z]/.test(password)) {
    registerMessage.textContent = 'Password needs an uppercase letter.';
    return;
  }
  if (!/[0-9]/.test(password)) {
    registerMessage.textContent = 'Password needs a number.';
    return;
  }
  if (!/[^A-Za-z0-9]/.test(password)) {
    registerMessage.textContent = 'Password needs a special character, like ! or #.';
    return;
  }
  if(password !== confirm) {
    registerMessage.textContent = 'Passwords do not match.';
    return;
  }
  if(password !== confirm) {
    registerMessage.textContent = 'Passwords do not match.';
    return;
  }

  try {
    const result = await sendJson('/users', 'POST', { name, email, password });
    registerMessage.textContent = result.data.message;

    if (result.ok) {
      showLoginBox();
      loginMessage.textContent = 'Account created. Please log in.';
    }
  } catch (error) {
    registerMessage.textContent = 'Could not reach the server.';
  }
};

//Login
const login = async () => {
  const email = document.getElementById('login-email').value;
  const password = document.getElementById('login-password').value;

  try {
    const result = await sendJson('/login', 'POST', { email, password });
    loginMessage.textContent = result.data.message;

    if (result.ok) {
      document.getElementById('login-password').value = '';
      showApp();
      showView('feed-view');
      loadFeed();
    }
  } catch (error) {
    loginMessage.textContent = 'Could not reach the server.';
  }
};


//Logout
const logout = async () => {
  try {
    await fetch(`${BASE_PATH}/login`, { method: 'DELETE' });
  } catch (error) {
    // Even if the server cannot be reached, go back to the login screen
  }
  loginMessage.textContent = 'You have been logged out.';
  showLoginBox();
  showAuth();
};

//Connect the buttons
document.getElementById('login-btn').addEventListener('click', login);
document.getElementById('register-btn').addEventListener('click', register);
document.getElementById('logout-btn').addEventListener('click', logout);
document.getElementById('show-register').addEventListener('click', showRegisterBox);
document.getElementById('show-login').addEventListener('click', showLoginBox);

// Every button with a data-view attribute switches to that view
document.querySelectorAll('[data-view]').forEach((button) => {
  button.addEventListener('click', () => showView(button.dataset.view));
});

checkLogin();

// Show or hide the password in the sign-up box
const eyeButton = document.querySelector('.toggle-password');
const registerPassword = document.getElementById('register-password');

eyeButton.addEventListener('click', () => {
  const isHidden = registerPassword.type === 'password';
  registerPassword.type = isHidden ? 'text' : 'password';
  eyeButton.querySelector('i').className = isHidden ? 'bi bi-eye-slash' : 'bi bi-eye';
});