import PortalPublications from '../../components/PortalPublications';

type Props = {
  path: string;
  workspaceId: string;
  revision: number;
  disabled?: boolean;
  save: (data: unknown) => Promise<unknown>;
};

/** Documentation Published content (NG-796-P4). Tree paging lands in a follow-up slice. */
export default function PublishedContentSection(props: Props) {
  return (
    <div className="portal-config-section">
      <p className="portal-help">
        Choose Wiki pages to release. Drafts and unreleased pages stay internal. Branch publish from the Wiki page
        actions uses the same release pipeline.
      </p>
      <PortalPublications
        path={props.path}
        workspaceId={props.workspaceId}
        revision={props.revision}
        disabled={!!props.disabled}
        save={props.save}
      />
    </div>
  );
}
