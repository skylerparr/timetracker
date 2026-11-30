import { useEffect, useState } from 'react';
import { socket, type SocketStatus } from '../api/socket';

export function useSocketStatus(): SocketStatus {
  const [status, setStatus] = useState<SocketStatus>(socket.status);
  useEffect(() => {
    setStatus(socket.status);
    return socket.onStatus(setStatus);
  }, []);
  return status;
}
