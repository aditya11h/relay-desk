export async function request(path='',body){
 const response=await fetch('/api/items'+path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})
 const data=await response.json()
 if(!response.ok)throw new Error(data.error||'Please try again.')
 return data
}
