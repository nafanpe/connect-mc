import axios from 'axios'
import Cookies from 'js-cookie'

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL
const axiosInstance = axios.create({
    baseURL: `${API_BASE_URL}/api`
})

axiosInstance.interceptors.request.use((config) => {
    const token = Cookies.get('token')
    if(token){
        config.headers.Authorization = `Bearer ${token}`
    }
    return config
}, (error) => Promise.reject(error))

export default axiosInstance