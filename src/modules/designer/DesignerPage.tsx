import { ComponentLibrary } from '../../components/navigation/ComponentLibrary';
import { useUiStore } from '../../store/uiStore';
import { AutomatonStudio } from './AutomatonStudio';

export function DesignerPage() {
  const libraryOpen = useUiStore((s) => s.libraryOpen);
  return (
    <div className="studio">
      {libraryOpen ? <ComponentLibrary /> : null}
      <AutomatonStudio showLibraryToggle />
    </div>
  );
}
