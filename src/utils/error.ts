 export function serviceError (message: string, statusCode: number) {
    if (message.includes('server error') || statusCode == 500){
        throw new Error(message);
    }
 }