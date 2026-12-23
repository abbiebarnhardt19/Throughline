//access the api
const BASE = import.meta.env.VITE_API_URL || 'http://localhost:3000';
const TOKEN_KEY = 'st_token';

export const getToken   = () => localStorage.getItem(TOKEN_KEY);
export const setToken   = (t) => localStorage.setItem(TOKEN_KEY, t);
export const clearToken = () => localStorage.removeItem(TOKEN_KEY);

//call the API and unwrap the response
async function request(path, { method = 'GET', body, params } = {}) {
  const url = new URL(BASE + path);

  if (params) {
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, v);
    });
  }

  const token = getToken();

  let res;
  try {
    res = await fetch(url, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      },
      body: body ? JSON.stringify(body) : undefined
    });
  } catch {
    // network-level failure: server down, or CORS blocked the request
    const err = new Error(
      'Could not reach the server. Check that it is running and that CORS allows http://localhost:5173.'
    );
    err.status = 0;
    throw err;
  }

  const payload = await res.json().catch(() => ({}));

  //api error messages
  if (!res.ok) {
    const err = new Error(payload.error || `Request failed (${res.status})`);
    err.status  = res.status;
    err.details = payload.details;
    throw err;
  }

  return payload;
}

//all the api routes needed
export const api = {
  register: (body) => request('/api/auth/register', { method: 'POST', body }),
  login:    (body) => request('/api/auth/login',    { method: 'POST', body }),
  me:       ()     => request('/api/auth/me'),
  myPatients:    ()               => request('/api/users/my-patients'),
  listSymptoms:  (userId, params) => request(`/api/symptoms/user/${userId}`, { params }),
  getSymptom:    (id)             => request(`/api/symptoms/${id}`),
  createSymptom: (body)           => request('/api/symptoms', { method: 'POST', body }),
  updateSymptom: (id, body)       => request(`/api/symptoms/${id}`, { method: 'PUT', body }),
  deleteSymptom: (id)             => request(`/api/symptoms/${id}`, { method: 'DELETE' }),
  getSymptom:      (id)        => request(`/api/symptoms/${id}`),
  listMeds:        (symptomId) => request(`/api/medications/symptom/${symptomId}`),
  createMed:       (body)      => request('/api/medications', { method: 'POST', body }),
  deleteMed:       (id)        => request(`/api/medications/${id}`, { method: 'DELETE' }),
  myPatients:   (q = '')      => request(`/api/users/my-patients${q}`),
  listSymptoms: (userId, q = '') => request(`/api/symptoms/user/${userId}${q}`),
  updateSymptom: (id, body) => request(`/api/symptoms/${id}`, { method: 'PUT', body: body}),
  updateMed: (medId, body) =>  request(`/api/medications/${medId}`, { method: 'PUT', body: body }),
  updateAccount: (body)   => request('/api/users/me', { method: 'PUT', body }),
  deleteAccount: (userId) => request(`/api/users/${userId}`, { method: 'DELETE' }),
};