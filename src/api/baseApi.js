import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import { API_BASE_URL } from '@env';



const hasFormDataValue = (formData, key) => {
  if (!formData) return false;
  if (typeof formData.has === 'function') {
    return formData.has(key);
  }
  if (Array.isArray(formData._parts)) {
    return formData._parts.some(p => p[0] === key);
  }
  return false;
};

const setFormDataValue = (formData, key, value) => {
  if (!formData) return;
  if (typeof formData.set === 'function') {
    formData.set(key, value);
  } else if (Array.isArray(formData._parts)) {
    const idx = formData._parts.findIndex(p => p[0] === key);
    if (idx !== -1) {
      formData._parts[idx][1] = value;
    } else {
      formData._parts.push([key, value]);
    }
  } else if (typeof formData.append === 'function') {
    formData.append(key, value);
  }
};

export const baseApi = createApi({
  reducerPath: 'api',
  baseQuery: async (args, api, extraOptions) => {
    const baseUrl = API_BASE_URL;

    if (args && typeof args === 'object') {
      const isFormData = args.body && (Array.isArray(args.body._parts) || typeof args.body.append === 'function');
      if (isFormData) {
        if (hasFormDataValue(args.body, 'company')) {
          setFormDataValue(args.body, 'company', 'KDN');
        }
        if (hasFormDataValue(args.body, 'company_user_code')) {
          setFormDataValue(args.body, 'company_user_code', 'KDN');
        }
      } else if (args.body && typeof args.body === 'object') {
        if ('company' in args.body) {
          args.body.company = 'KDN';
        }
        if ('company_user_code' in args.body) {
          args.body.company_user_code = 'KDN';
        }
      }

      if (args.params && typeof args.params === 'object') {
        if ('company' in args.params) {
          args.params.company = 'KDN';
        }
        if ('company_user_code' in args.params) {
          args.params.company_user_code = 'KDN';
        }
      }
    }

    try {
      const result = await fetchBaseQuery({
        baseUrl: baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`,
      })(args, api, extraOptions);
      return result;
    } catch (err) {
      throw err;
    }
  },
  tagTypes: ['User', 'Auth', 'Dashboard', 'Dimension'],
  keepUnusedDataFor: 600,
  endpoints: builder => ({
    getFunctionalityCheck: builder.mutation({
      query: body => {
        const formData = new FormData();
        formData.append('company', body.company || 'KDN');

        return {
          url: 'access/functionality_checks.php',
          method: 'POST',
          body: formData,
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        };
      },
    }),
    getDimensionDropdown: builder.mutation({
      query: body => {
        const formData = new FormData();
        formData.append('company', body.company || 'KDN');

        return {
          url: 'dropdown/dimension1.php',
          method: 'POST',
          body: formData,
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        };
      },
    }),
    getStockMasterDropdown: builder.mutation({
      query: body => {
        const formData = new FormData();
        formData.append('company', 'KDN');
        if (body.price_list) {
          formData.append('price_list', body.price_list);
        }

        return {
          url: 'dropdown/stock_master.php',
          method: 'POST',
          body: formData,
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        };
      },
    }),
    getSalesCategory: builder.mutation({
      query: body => {
        const formData = new FormData();
        formData.append('company', 'KDN');

        return {
          url: 'dropdown/sales_category.php',
          method: 'POST',
          body: formData,
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        };
      },
    }),
    getSalesActivity: builder.mutation({
      query: body => {
        const formData = new FormData();
        formData.append('company', 'KDN');
        formData.append('sales_category', body.sales_category);

        return {
          url: 'dropdown/sales_activity.php',
          method: 'POST',
          body: formData,
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        };
      },
    }),
    getHospital: builder.mutation({
      query: body => {
        const formData = new FormData();
        formData.append('company', 'KDN');
        formData.append('user_id', body.id);

        return {
          url: 'dropdown/hospital.php',
          method: 'POST',
          body: formData,
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        };
      },
      transformResponse: response => {
        if (response.status === 'true' && Array.isArray(response.data)) {
          return {
            ...response,
            data: response.data.map(item => ({
              ...item,
              name: (item.name || '').replace(/&amp;/g, '&'),
            })),
          };
        }
        return response;
      },
    }),
    getSalesProgressStatus: builder.mutation({
      query: body => {
        const formData = new FormData();
        formData.append('company', 'KDN');
        formData.append('activity', body.activity);

        return {
          url: 'dropdown/sales_activity_progress_status.php',
          method: 'POST',
          body: formData,
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        };
      },
    }),
    toggleErpStatus: builder.mutation({
      query: body => {
        const formData = new FormData();
        formData.append('company', body.company || 'KDN');
        formData.append('activate', body.activate);

        return {
          url: 'access/erp_on_off.php',
          method: 'POST',
          body: formData,
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        };
      },
    }),
    getBankNames: builder.mutation({
      query: body => {
        const formData = new FormData();
        formData.append('company', body.company || 'KDN');

        return {
          url: 'dropdown/bank_name.php',
          method: 'POST',
          body: formData,
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        };
      },
    }),
    getCityDropdown: builder.mutation({
      query: body => {
        const formData = new FormData();
        formData.append('company', 'KDN');
        formData.append('user_id', body.id);
        if (body.city) {
          formData.append('city', body.city);
        }
        return {
          url: 'dropdown/city.php',
          method: 'POST',
          body: formData,
          headers: { 'Content-Type': 'multipart/form-data' },
        };
      },
    }),
    getTitleDropdown: builder.mutation({
      query: body => {
        const formData = new FormData();
        formData.append('company', 'KDN');
        formData.append('user_id', body.id);
        return {
          url: 'dropdown/title.php',
          method: 'POST',
          body: formData,
          headers: { 'Content-Type': 'multipart/form-data' },
        };
      },
    }),
    getCommunityDropdown: builder.mutation({
      query: body => {
        const formData = new FormData();
        formData.append('company', 'KDN');
        formData.append('community', body.community !== undefined ? body.community : '');
        return {
          url: 'dropdown/community.php',
          method: 'POST',
          body: formData,
          headers: { 'Content-Type': 'multipart/form-data' },
        };
      },
    }),
    getAdministrativeRoleDropdown: builder.mutation({
      query: body => {
        const formData = new FormData();
        formData.append('company', 'KDN');
        formData.append('administrative_role', body.administrative_role !== undefined ? body.administrative_role : '');
        return {
          url: 'dropdown/administrative_role.php',
          method: 'POST',
          body: formData,
          headers: { 'Content-Type': 'multipart/form-data' },
        };
      },
    }),
    getStockMasterMainDropdown: builder.mutation({
      query: body => {
        const formData = new FormData();
        formData.append('company', 'KDN');
        return {
          url: 'dropdown/stock_master_main.php',
          method: 'POST',
          body: formData,
          headers: { 'Content-Type': 'multipart/form-data' },
        };
      },
    }),
    getDepartmentDropdown: builder.mutation({
      query: body => {
        const formData = new FormData();
        formData.append('company', 'KDN');
        if (body.department) {
          formData.append('department', body.department);
        }
        return {
          url: 'dropdown/department.php',
          method: 'POST',
          body: formData,
          headers: { 'Content-Type': 'multipart/form-data' },
        };
      },
    }),
    getSurgicalSpecialityDropdown: builder.mutation({
      query: body => {
        const formData = new FormData();
        formData.append('company', 'KDN');
        if (body.surgical_speciality) {
          formData.append('surgical_speciality', body.surgical_speciality);
        }
        return {
          url: 'dropdown/surgical_speciality.php',
          method: 'POST',
          body: formData,
          headers: { 'Content-Type': 'multipart/form-data' },
        };
      },
    }),
    getProductPlanCategoryDropdown: builder.mutation({
      query: body => {
        const formData = new FormData();
        formData.append('company', 'KDN');
        formData.append('user_id', body.user_id);
        return {
          url: 'dropdown/product_plan_category.php',
          method: 'POST',
          body: formData,
          headers: { 'Content-Type': 'multipart/form-data' },
        };
      },
    }),
    postSampleData: builder.mutation({
      query: body => {
        const formData = new FormData();
        Object.keys(body).forEach(key => {
          if (key === 'purch_order_details') {
            formData.append(
              key,
              typeof body[key] === 'string'
                ? body[key]
                : JSON.stringify(body[key]),
            );
          } else if (key === 'memo') {
            formData.append(
              key,
              typeof body[key] === 'string'
                ? body[key]
                : JSON.stringify(body[key]),
            );
          } else {
            formData.append(key, body[key]);
          }
        });
        return {
          url: 'portal/post_sample_data.php',
          method: 'POST',
          body: formData,
          headers: { 'Content-Type': 'multipart/form-data' },
        };
      },
    }),
    getPaymentTermsDropdown: builder.mutation({
      query: body => {
        const formData = new FormData();
        formData.append('company', 'KDN');
        return {
          url: 'dropdown/payment_terms.php',
          method: 'POST',
          body: formData,
          headers: { 'Content-Type': 'multipart/form-data' },
        };
      },
      transformResponse: response => {
        if (response.status === 'true' && Array.isArray(response.data)) {
          return {
            ...response,
            data: response.data.map(item => {
              const cleanedItem = {};
              Object.keys(item).forEach(key => {
                cleanedItem[key.trim()] = item[key];
              });
              return cleanedItem;
            }),
          };
        }
        return response;
      },
    }),
    getCustomerTypeDropdown: builder.mutation({
      query: body => {
        const formData = new FormData();
        formData.append('company', 'KDN');
        return {
          url: 'dropdown/customer_type.php',
          method: 'POST',
          body: formData,
          headers: { 'Content-Type': 'multipart/form-data' },
        };
      },
      transformResponse: response => {
        if (response.status === 'true' && Array.isArray(response.data)) {
          return {
            ...response,
            data: response.data.map(item => {
              const cleanedItem = {};
              Object.keys(item).forEach(key => {
                cleanedItem[key.trim()] = item[key];
              });
              return cleanedItem;
            }),
          };
        }
        return response;
      },
    }),
    addHospital: builder.mutation({
      query: body => {
        const formData = new FormData();
        formData.append('company', 'KDN');
        formData.append('user_id', body.user_id);
        formData.append('name', body.name);
        formData.append('address', body.address || '');
        formData.append('city', body.city || '');
        formData.append('cust_type', body.cust_type);
        formData.append('beds', body.beds);
        formData.append('payment_terms', body.payment_terms);
        formData.append('segment', body.segment);

        return {
          url: 'portal/hospital_post.php',
          method: 'POST',
          body: formData,
          headers: { 'Content-Type': 'multipart/form-data' },
        };
      },
    }),
  }),
});

export const {
  useGetFunctionalityCheckMutation,
  useGetDimensionDropdownMutation,
  useGetStockMasterDropdownMutation,
  useGetSalesCategoryMutation,
  useGetSalesActivityMutation,
  useGetHospitalMutation,
  useGetSalesProgressStatusMutation,
  useToggleErpStatusMutation,
  useGetBankNamesMutation,
  useGetCityDropdownMutation,
  useGetTitleDropdownMutation,
  useGetCommunityDropdownMutation,
  useGetAdministrativeRoleDropdownMutation,
  useGetStockMasterMainDropdownMutation,
  useGetDepartmentDropdownMutation,
  useGetProductPlanCategoryDropdownMutation,
  useGetSurgicalSpecialityDropdownMutation,
  usePostSampleDataMutation,
  useGetPaymentTermsDropdownMutation,
  useGetCustomerTypeDropdownMutation,
  useAddHospitalMutation,
} = baseApi;

export default baseApi;
