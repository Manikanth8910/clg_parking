const BASE_CONFIG = {
    APP_NAME: "VNR Parking Manager",
    ORG_NAME: "VNRVJIET",
};

const MODE = "COLLEGE"; 

const getAppConfig = () => {
    return {
        ...BASE_CONFIG,
        APP_NAME: "VNR Parking Manager",
        ID_LABEL: "Faculty ID", 
        USER_TYPES: {
            regular: "Teaching Faculty",
            staff: "Non-Teaching Staff",
        },
        EXTRA_FIELDS: []
    };
};

export const APP_CONFIG = getAppConfig();
