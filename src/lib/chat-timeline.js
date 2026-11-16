export function mergeMessages(previous,incoming) {
 const messages=new Map(previous.map(message=>[message.id,message]));
 for(const message of incoming)messages.set(message.id,{...messages.get(message.id),...message});
 return [...messages.values()].sort((a,b)=>new Date(a.createdAt)-new Date(b.createdAt)||a.id.localeCompare(b.id));
}
