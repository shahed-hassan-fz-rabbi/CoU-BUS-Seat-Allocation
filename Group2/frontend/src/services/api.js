import axios from 'axios';
export const api = axios.create({ baseURL: 'http://localhost:5000/api', timeout: 10000 });
export const errorMessage = err => err.response?.data?.error || 'Could not reach the bus service. Check the local API and try again.';
