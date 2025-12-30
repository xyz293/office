import axios, { AxiosError, AxiosRequestConfig, AxiosProgressEvent } from 'axios';
import { message as AntMessage } from 'antd';
import storage from './storage';
const env = import.meta.env.VITE_NODE_ENV as
  | 'devlocal'
  | 'development'
  | 'production'
  | 'test'
  | 'uat';

interface Result<T = any> {
  headers?: any;
  code: number;
  data: T;
  message: string;
  result?: T;
}

interface StreamResponse<T = any> {
  request: Promise<Result<T>>;
  onProgress: (callback: (progress: number, loaded: boolean) => void) => void;
  abort: () => void;
}
const localOrigin = env === 'production' ?  import.meta.env.VITE_PROD_URL : window.location.origin;

// 获取 OnlyOffice SDK 基础路径，支持微前端环境
export const getOnlyOfficeSdkBasePath = (): string => {
  return '';
};
// 创建 axios 实例
//子应用baseURL设置成主应用的域名解决跨越问题 baseURL: `${localOrigin}/api`,
const axiosInstance = axios.create({
  baseURL: `${localOrigin}/api`,
  timeout: 1000 * 60 * 5,
  timeoutErrorMessage: '请求超时，请稍后再试',
  headers: {
    'Content-Type': 'application/json;charset=utf-8',
  },
});

// 请求拦截
axiosInstance.interceptors.request.use(
  (config) => {
    const token = storage.get('token');
    const area = storage.get<StoreStorage>('area')?.state?.area;
    if (token) {
      config.headers['x-access-token'] = token;
    }
    // 安全环保模块不加area
    if (area && config.url?.indexOf('gas-safeeco') === -1) {
      config.headers['area'] = area;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  },
);

// 响应拦截
axiosInstance.interceptors.response.use(
  async (res) => {
    // 统一处理 blob 响应
    if (res.config.responseType === 'blob') {
      const contentType = res.headers['content-type'] || res.data.type;
      // 判断是否为 json
      if (contentType && contentType.indexOf('application/json') !== -1) {
        // 解析 blob 为 json
        let text = '';
        if (res.data.text) {
          text = await res.data.text();
        } else {
          text = await (new Response(res.data)).text();
        }
        try {
          const json = JSON.parse(text);
          // 业务错误处理
          if (json && json.code && json.code !== 200) {
            handleReqError(json.code, json.message);
            return Promise.reject(json);
          }
          // 兼容部分后端直接返回 json blob
          return json;
        } catch {
          // 不是 json，走下载逻辑
        }
      } else {
        // 处理二进制流下载
        const blob = new Blob([res.data], { type: contentType || 'application/octet-stream' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;

        // 从响应头获取文件名，如果没有则使用默认名称
        const contentDisposition = res.headers['content-disposition'];
        let filename = 'download';
        if (contentDisposition) {
          const filenameMatch = contentDisposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/);
          if (filenameMatch && filenameMatch[1]) {
            // 解码URL编码的文件名
            filename = decodeURIComponent(filenameMatch[1].replace(/['"]/g, ''));
          }
        }

        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
        return {
          code: 200,
          data: null,
          message: '下载成功',
        };
      }
    }
    const resData = res.data;
    if (!resData) throw new Error('请求出错，请稍候重试');
    const { code, message } = resData;
    if (code === 200) {
      // 业务请求成功
      return resData;
    } else {
      handleReqError(code, message).then();
    }
  },
  (error: AxiosError<Result>) => {
    const { response, message } = error || {};
    const errMsg = response?.data?.message || message || '操作失败,系统异常!';
    AntMessage.error(errMsg);
    const status = response?.status;
    if (status === 401) {
      handleReqError(401, message).then();
    }
    return Promise.reject(error);
  },
);

const handleReqError = async (code: number, msg: string) => {
  if (code === 401) {
    // 系统用户跳转到本系统登录页，泛微用户跳转到泛微登录页。
    const userInfo = storage.get<UserInfo>('userInfo');
    // 清除 token 并跳转到登录页
    storage.remove('token');
    storage.remove('userInfo');
    storage.remove('departs');
    storage.remove('logged-data')

    // 0 系统 1泛微同步  // token 过期，清除 token 并跳转到登录页
    if (userInfo?.source === 0) {
      window.location.href = `${localOrigin}/login/`;
    } else {
      window.location.href = `${localOrigin}/outLogin/`;
    }
  } else {
    // 业务请求错误
    AntMessage.error(msg);
    throw new Error(msg || '请求出错，请稍候重试');
  }
};

// 类型守卫函数
function isAxiosError(error: any): error is AxiosError {
  return error.isAxiosError === true;
}


class Request {
  private request<T = any>(method: string, url: string, params?: any, config?: AxiosRequestConfig): Promise<Result<T>> {
    return axiosInstance({
      method,
      url,
      data: method === 'get' || method === 'delete' ? undefined : params,
      params: method === 'get' || method === 'delete' ? params : undefined,
      ...config,
    });
  }

  get<T = any>(url: string, params?: any, config?: AxiosRequestConfig): Promise<Result<T>> {
    return this.request('get', url, params, config);
  }

  post<T = any>(url: string, params?: any, config?: AxiosRequestConfig): Promise<Result<T>> {
    return this.request('post', url, params, config);
  }

  put<T = any>(url: string, params?: any, config?: AxiosRequestConfig): Promise<Result<T>> {
    return this.request('put', url, params, config);
  }

  delete<T = any>(url: string, params?: any, config?: AxiosRequestConfig): Promise<Result<T>> {
    return this.request('delete', url, params, config);
  }

  getStream<T = any>(
    url: string,
    params?: any,
    config?: AxiosRequestConfig,
  ): StreamResponse<T> {
    const progressCallbacks: Array<(progress: number, loaded: boolean) => void> = [];
    const abortController = new AbortController();

    const requestConfig: AxiosRequestConfig = {
      method: 'get',
      url,
      params,
      signal: abortController.signal,
      onDownloadProgress: (progressEvent: AxiosProgressEvent) => {
        const { loaded, total = 0 } = progressEvent;
        const progress = total ? Math.round((loaded * 100) / total) : 0;
        const isLoaded = progress >= 100;
        progressCallbacks.forEach(cb => cb(progress, isLoaded));
      },
      ...config,
    };

    const request = axiosInstance(requestConfig).then((response): Promise<Result<T>> => {
      if (!response.data) {
        return Promise.reject({
          code: 500,
          message: '响应数据为空',
          data: null,
        } as Result<T>);
      }

      // 如果后端返回的数据已经是Result格式
      if (typeof response.data === 'object' && 'code' in response.data && 'data' in response.data) {
        const result = response.data as Result<T>;
        // 检查业务代码是否成功
        if (result.code !== 200) {
          return Promise.reject<Result<T>>(result); // 明确指定泛型类型
        }
        return Promise.resolve(result);
      }

      // 否则包装成Result格式
      return Promise.resolve({
        code: 200,
        data: response.data as T,
        message: 'success',
      } as Result<T>);
    }).catch((error: AxiosError | Result<T>): Promise<never> => {
      // 处理Axios错误
      if (isAxiosError(error)) {
        if (error.code === 'ECONNABORTED') {
          error.message = '请求超时，请稍后重试';
        }

        const resultError: Result<T> = {
          code: error.response?.status || 500,
          message: error.message,
          data: null,
        } as Result<T>;

        // 处理401等错误状态
        if (error.response?.status === 401) {
          handleReqError(401, error.message).catch(() => {
          });
        }

        return Promise.reject(resultError);
      }

      // 处理业务错误Result
      if (typeof error === 'object' && 'code' in error && 'message' in error) {
        handleReqError((error as Result).code, (error as Result).message).catch(() => {
        });
        return Promise.reject(error);
      }

      // 处理未知错误
      return Promise.reject({
        code: 500,
        message: '未知错误',
        data: null,
      } as Result<T>);
    });

    return {
      request,
      onProgress: (callback) => {
        progressCallbacks.push(callback);
      },
      abort: () => abortController.abort(),
    };
  }
}

export default new Request();
