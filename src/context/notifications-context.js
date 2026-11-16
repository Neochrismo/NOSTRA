import{createContext,useContext}from'react';
export const NotificationsContext=createContext({unreadMessages:0,unreadNotifications:0,revision:0,refresh:()=>{}});
export const useNotifications=()=>useContext(NotificationsContext);
