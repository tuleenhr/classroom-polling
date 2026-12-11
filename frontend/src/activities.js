//an interceptor intercepts any request we are about to send and automatically adds the headers
//axios is what does it for us.
//the axios interceptor will check if we have an access token and add the appropriate headers

import axios from 'axios';
import { ACCESS_TOKEN } from './constants';
import { API_BASE_URL } from './services/api';

const activities = axios.create({
  baseURL: API_BASE_URL
})

activities.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem(ACCESS_TOKEN)
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => Promise.reject(error)
)

export default activities;