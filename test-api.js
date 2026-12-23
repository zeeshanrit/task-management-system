
const API_URL = process.env.API_URL;
const API_ORIGIN = process.env.API_ORIGIN || 'http://localhost:5173';
const API_EMAIL = process.env.API_EMAIL;
const API_PASSWORD = process.env.API_PASSWORD;
const API_ROOT = API_URL?.replace(/\/$/, '');

if (!API_URL) {
  throw new Error('API_URL is required');
}

if (!API_EMAIL || !API_PASSWORD) {
  throw new Error(
    'API_EMAIL and API_PASSWORD are required for the authenticated smoke check'
  );
}

async function main() {
  // 1. Check backend health.
  const health = await fetch(`${API_ROOT}/health`);

  if (!health.ok) {
    throw new Error(`Health check failed: ${health.status}`);
  }

  console.log('Health:', await health.json());

  // 2. Register a test account or log in if it already exists.
  const credentials = {
    email: API_EMAIL,
    password: API_PASSWORD,
  };

  const authHeaders = {
    'Content-Type': 'application/json',
    Origin: API_ORIGIN,
  };

  let auth = await fetch(`${API_ROOT}/auth/register`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify(credentials),
  });

  if (auth.status === 409) {
    auth = await fetch(`${API_ROOT}/auth/login`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify(credentials),
    });
  }

  if (!auth.ok) {
    throw new Error(
      `Authentication failed: ${auth.status} ${await auth.text()}`
    );
  }

  const authData = await auth.json();
  const token = authData.token;

  if (!token) {
    throw new Error('Authentication response did not include a session token');
  }

  console.log('Authentication: Successful');

  // 3. Retrieve tasks using Bearer-token authentication.
  const tasks = await fetch(`${API_ROOT}/tasks`, {
    headers: {
      Authorization: `Bearer ${token}`,
      Origin: API_ORIGIN,
    },
  });

  if (!tasks.ok) {
    throw new Error(
      `Task request failed: ${tasks.status} ${await tasks.text()}`
    );
  }

  console.log('Tasks:', await tasks.json());

  // 4. Log out the test account.
  const logout = await fetch(`${API_ROOT}/auth/logout`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      Origin: API_ORIGIN,
    },
  });

  if (!logout.ok) {
    throw new Error(`Logout failed: ${logout.status} ${await logout.text()}`);
  }

  console.log('Logout: Successful');
  console.log('API smoke test completed successfully.');
}

main().catch((error) => {
  console.error('API smoke test failed:', error.message);
  process.exitCode = 1;
});
