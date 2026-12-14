export function generateReferralCode(length:number): string {
  const digits =
    "ABCDEFGHIJKlmnopqrstuvwxyz0123456789";
  let uniqueToken = "";

  const array = new Uint32Array(length);
  crypto.getRandomValues(array);
  for (let i = 0; i < length; i++) {
    uniqueToken += digits[array[i]! % digits.length];
  }
  return uniqueToken;  
}

export function referralCode(firstname:string):string {
  let code = ""
  // let numbers= [1,2,3,4,5,6,7,8,9,0]

  code = `${firstname.toUpperCase()}` + Math.random().toString().slice(2,8)
  return code
}