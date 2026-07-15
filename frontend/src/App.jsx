import { useState } from "react";
import WidgetCard from "./components/WidgetCard";
import RegistrationScreen from "./screens/RegistrationScreen";
import MonitoringScreen from "./screens/MonitoringScreen";

export default function App() {
  const [registeredName, setRegisteredName] = useState(null);
  const [monitorStatus, setMonitorStatus] = useState("monitoring");

  return (
    <WidgetCard title={registeredName ? "Monitoring" : "Identity Check"} status={registeredName ? monitorStatus : "idle"}>
      {registeredName ? (
        <MonitoringScreen registeredName={registeredName} onStatusChange={setMonitorStatus} />
      ) : (
        <RegistrationScreen onRegistered={setRegisteredName} />
      )}
    </WidgetCard>
  );
}
