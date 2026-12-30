export const goneFrom = (device: Pick<GPUDevice, "lost" | "destroy">): Promise<string> =>
  new Promise((tells) => {
    let ours = false;
    const end = device.destroy.bind(device);
    device.destroy = () => {
      ours = true;
      return end();
    };
    void device.lost.then(({ reason, message }) => {
      if (!ours) tells(message || reason);
    });
  });
